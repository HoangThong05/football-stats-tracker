package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.config.FootballDataStore;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Job dinh ky keo tran dau tu football-data.org va luu vao SQL Server.
 * Nho vay du lieu tran (dac biet lich sap dien ra) luon co san trong DB
 * de gui thong bao email, khong phu thuoc vao viec nguoi dung co mo trang hay khong.
 */
@Service
public class MatchSyncService {

    private static final Logger log = LoggerFactory.getLogger(MatchSyncService.class);

    // 6 giai dang hien thi tren frontend.
    static final List<String> COMPETITIONS = List.of("PL", "PD", "BL1", "SA", "FL1", "CL");

    // Cua so dong bo: 2 ngay truoc (ket qua moi) -> 14 ngay toi (lich sap da).
    private static final int PAST_DAYS = 2;
    private static final int FUTURE_DAYS = 14;
    // Mot lan goi lay du 14 ngay truoc -> cung nuoi luon tab Ket qua. Phan cu hon PAST_DAYS KHONG ghi vao match_fixture (nhu truoc).
    private static final int RESULT_DAYS = 14;
    /** Moi nhip toi da bay nhieu giai -> dong bo (ke ca luc khoi dong) khong an het luot cua nguoi dang xem. */
    private static final int MAX_SYNC_PER_TICK = 2;

    /*
     * Cua so coi la "dang co bong lan".
     *
     * Lui 3 gio: mot tran keo dai chung 2 tieng, cong bu gio va hiep phu.
     * Tien 10 phut: bat dau day nhip TRUOC gio bong lan, de phut dau tien da co so lieu
     * dung thay vi doi den nhip sau moi biet tran da bat dau.
     */
    private static final Duration LIVE_LOOKBACK = Duration.ofHours(3);
    private static final Duration LIVE_LOOKAHEAD = Duration.ofMinutes(10);
    /** Chi khi lan goi gop khong dung duoc: goi tung giai, moi nhip toi da 3, cac giai con lai o nhip ke tiep (1 phut). */
    private static final int MAX_LIVE_SINGLE_PER_TICK = 3;
    private static final int MAX_REPAIR_PER_TICK = 2;
    /** Khoa trong bang SYNC (canh ma giai) cua job truc tiep va job sua tran ket. */
    static final String LIVE = "LIVE";
    static final String REPAIR = "REPAIR";
    /** Ba job ghi match_fixture dung CHUNG mot quyen: phan hoi cu khong bao gio de len ti so moi. */
    private static final String LEASE = "match-sync";
    private static final Duration LEASE_MAX = Duration.ofMinutes(5);
    private static final List<String> LIVE_STATUSES =
            List.of("SCHEDULED", "TIMED", "IN_PLAY", "PAUSED");

    // So ngay nhin lui khi "sua tran cu bi ket trang thai" - xem repairUnfinishedPastMatches.
    private static final int REPAIR_PAST_DAYS = 30;

    private final FootballDataClient client;
    private final MatchFixtureRepository repository;
    private final PredictionScoringService scoringService;

    /*
     * Gio bong lan (kickoff) cua cac tran trong cua so dong bo, nap tu syncAll moi 60 phut.
     * syncLiveCompetitions xem danh sach nay TRONG RAM de biet "co dang gio bong lan khong"
     * ma KHONG phai truy van DB - nho vay ngoai gio co tran, Neon duoc ngu (do compute-hours).
     */
    private volatile List<Instant> kickoffs = List.of();
    // syncAll da nap lich lan nao chua. Khi CHUA nap (vua khoi dong), khong duoc dung cache
    // rong de bo qua dong bo live - co the dang co tran live ma minh chua biet. Chi khi DA nap
    // ma van rong (vd trai mua) moi thuc su "khong co gi de dong bo".
    private volatile boolean kickoffsLoaded = false;

    private final FootballDataGuard guard;
    private final MatchesService matchesService;
    private final FootballDataStore store;
    private final JobLease lease;

    /** Ma giai / LIVE / REPAIR -> lan chay xong gan nhat cua BAT KY ban backend nao; null = chua doc tu database (vua khoi dong). */
    private Map<String, Instant> lastSync;
    /** Lan thu gan nhat ke ca that bai: giai loi khong bi goi lai moi phut. */
    private final Map<String, Instant> lastAttempt = new HashMap<>();
    /** Admin bam dong bo ma chua du luot: cac nhip sau lam not. */
    private final Set<String> forced = new LinkedHashSet<>();
    /** Giai chua kip lay ti so / chua kip sua o nhip truoc. */
    private final Set<String> pendingLive = new LinkedHashSet<>();
    private final Set<String> pendingRepair = new LinkedHashSet<>();

    @Value("${app.sync.matches-interval-ms:3600000}")
    private long syncIntervalMs = 3_600_000;
    @Value("${app.sync.live-interval-ms:600000}")
    private long liveIntervalMs = 600_000;
    @Value("${app.sync.repair-interval-ms:21600000}")
    private long repairIntervalMs = 21_600_000;

    public MatchSyncService(FootballDataClient client, MatchFixtureRepository repository,
                            PredictionScoringService scoringService, FootballDataGuard guard, MatchesService matchesService,
                            FootballDataStore store, JobLease lease) {
        this.lease = lease;
        this.store = store;
        this.matchesService = matchesService;
        this.client = client;
        this.repository = repository;
        this.scoringService = scoringService;
        this.guard = guard;
    }

    /**
     * Moi phut xem TRONG RAM giai nao den han (app.sync.matches-interval-ms, 60 phut), dong bo toi da MAX_SYNC_PER_TICK giai.
     * Vua khoi dong: lan dong bo truoc nam trong database -> con han thi KHONG goi nguon; gio bong lan doc tu match_fixture nen
     * job truc tiep biet ngay co tran hay khong.
     */
    @Scheduled(
            initialDelayString = "${app.sync.initial-delay-ms:10000}",
            fixedDelayString = "${app.sync.tick-ms:60000}")
    public synchronized void syncDue() {
        start();
        if (due().isEmpty()) return;
        runAlone(() -> {
            List<String> due = due();       // ban backend kia co the vua lam xong
            sync(due.subList(0, Math.min(MAX_SYNC_PER_TICK, due.size())));
        });
    }

    /** Dong bo ca 6 giai ngay (nut cua admin). Khong du luot thi cac nhip sau lam not. */
    public synchronized void syncAll() {
        start();
        forced.addAll(COMPETITIONS);
        runAlone(() -> sync(List.copyOf(forced)));
    }

    private void start() {
        if (lastSync != null) return;
        lastSync = new HashMap<>(store.lastSyncs());
        loadKickoffs(List.of());
    }

    /** Chi mot ban backend lam viec voi match_fixture tai mot thoi diem; cam quyen roi moi doc lai "ai da lam gi, luc nao". */
    private void runAlone(Runnable work) {
        if (!lease.tryAcquire(LEASE, LEASE_MAX)) return;
        try {
            store.lastSyncs().forEach((k, at) -> lastSync.merge(k, at, (a, b) -> a.isAfter(b) ? a : b));
            work.run();
        } finally {
            lease.release(LEASE);
        }
    }

    /** Giai den han, lau chua dong bo nhat truoc. */
    private List<String> due() {
        Instant now = Instant.now();
        return COMPETITIONS.stream()
                .filter(c -> forced.contains(c) || isOlder(lastSync.get(c), now, syncIntervalMs))
                .filter(c -> isOlder(lastAttempt.get(c), now, 300_000))
                .sorted(Comparator.comparing(c -> lastSync.getOrDefault(c, Instant.EPOCH)))
                .toList();
    }

    private static boolean isOlder(Instant at, Instant now, long ms) {
        return at == null || at.isBefore(now.minusMillis(ms));
    }

    /**
     * Dong bo lich nhuong nguoi dung, nhung khong bao gio bi bo doi: chua tung dong bo hoac tre tu 10 phut thi dung phan de danh cua job.
     * (Thu tai 2 backend + 10 nguoi: trang chi tiet chiem luot lien tuc, muc BACKGROUND khong chen vao duoc hon 7 phut.)
     */
    private boolean overdue(String code) {
        return isOlder(lastSync.get(code), Instant.now(), syncIntervalMs + 600_000);
    }

    private void sync(List<String> codes) {
        LocalDate today = LocalDate.now();
        LocalDate from = today.minusDays(RESULT_DAYS);
        LocalDate to = today.plusDays(FUTURE_DAYS + 1); // hoi du mot ngay, cat lai khi ghi (xem MatchesService.lastUpcomingDay)

        List<Instant> collected = new ArrayList<>();
        int totalSaved = 0;
        boolean usedReserve = false;
        for (String code : codes) {
            try {
                // Phan de danh chi co 2 luot: moi nhip lay 1, chua 1 cho ti so truc tiep
                boolean reserve = overdue(code) && !usedReserve;
                guard.acquireScheduled(reserve ? FootballDataGuard.Priority.LIVE
                        : forced.contains(code) ? FootballDataGuard.Priority.USER : FootballDataGuard.Priority.BACKGROUND);
                usedReserve |= reserve;
                lastAttempt.put(code, Instant.now());
                totalSaved += syncCompetition(code, from, to, collected);
                forced.remove(code);
            } catch (FootballDataGuard.UpstreamBusy busy) {
                break; // het luot: cac giai con lai van den han, nhip sau lam tiep
            } catch (Exception ex) {
                // 1 giai loi (vd 429 rate-limit) khong duoc lam dung cac giai con lai.
                log.warn("Dong bo tran that bai cho giai {}: {}", code, ex.getMessage());
            }
        }
        loadKickoffs(collected);
        if (totalSaved > 0) log.info("Dong bo tran {}: luu/cap nhat {} tran.", codes, totalSaved);
    }

    /** Gio bong lan cua MOI giai tu match_fixture (khong chi giai vua dong bo), cong voi cac tran vua lay ve. */
    private void loadKickoffs(List<Instant> justSynced) {
        Set<Instant> all = new HashSet<>(justSynced);
        boolean complete = false;
        try {
            Instant now = Instant.now();
            repository.findByUtcDateBetweenOrderByUtcDateAsc(now.minus(LIVE_LOOKBACK), now.plus(Duration.ofDays(FUTURE_DAYS)))
                    .forEach(m -> all.add(m.getUtcDate()));
            complete = true;
        } catch (RuntimeException ex) {
            log.warn("Khong doc duoc gio bong lan tu database: {}", ex.getMessage());
            all.addAll(kickoffs);
        }
        // Trao doi tham chieu (atomic nho volatile) cho job live doc gio bong lan moi nhat.
        this.kickoffs = List.copyOf(all);
        if (complete || !justSynced.isEmpty()) this.kickoffsLoaded = true;
    }

    /**
     * Ti so truc tiep: cu app.sync.live-interval-ms (10 phut) khi dang co bong lan, MOT lan goi lay ca 6 giai -> giai nao cung
     * duoc cap nhat nhu nhau, chi ton 1 luot.
     *
     * Khong tin mu quang lan goi gop: tran dang le phai co ma thieu thi goi rieng giai do; lan goi gop loi thi goi tung giai
     * dang da, moi nhip 3 giai, phan con lai o nhip ke tiep. Het luot thi bo nhip, mot phut sau thu lai voi muc uu tien cao nhat.
     *
     * Nhip 1 phut chi xem trong RAM (kickoffs, lastSync): khong co bong lan thi khong cham DB, Neon duoc ngu.
     */
    @Scheduled(
            initialDelayString = "${app.sync.live-initial-delay-ms:60000}",
            fixedDelayString = "${app.sync.tick-ms:60000}")
    public synchronized void syncLiveCompetitions() {
        start();
        if (!isLiveWindowNow(Instant.now())) {
            pendingLive.clear();
            return;
        }
        if (!liveDue()) return;
        runAlone(() -> {
            if (liveDue()) syncLive();
        });
    }

    private boolean liveDue() {
        // Som hon 30 s: nhip dem theo phut, khong de 10 phut thanh 11
        return !pendingLive.isEmpty() || isOlder(lastSync.get(LIVE), Instant.now(), liveIntervalMs - 30_000);
    }

    private void syncLive() {
        Instant now = Instant.now();
        // Loc theo GIO BONG LAN, khong theo IN_PLAY: status trong DB cung chi doi sau moi lan dong bo
        List<MatchFixture> expected = repository.findByStatusInAndUtcDateBetween(
                LIVE_STATUSES, now.minus(LIVE_LOOKBACK), now.plus(LIVE_LOOKAHEAD));
        if (expected.isEmpty()) {
            pendingLive.clear();
            lastSync.put(LIVE, now); // moi tran da xong: khong hoi DB lai moi phut. Chi trong RAM, khong ghi
            return;
        }

        LocalDate today = LocalDate.now();
        int saved = 0;
        try {
            if (pendingLive.isEmpty()) {
                Set<Long> seen = new HashSet<>();
                guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
                try {
                    saved += saveCombined(client.getMatchesOf(COMPETITIONS, today.minusDays(1), today.plusDays(2)), today, seen);
                } catch (HttpClientErrorException.TooManyRequests ex) {
                    return; // moi ban backend dang ngung goi; het han thi goi gop lai tu dau
                } catch (RuntimeException ex) {
                    log.warn("Lay ti so gop 6 giai that bai, chuyen sang tung giai: {}", ex.getMessage());
                }
                expected.stream().filter(m -> !seen.contains(m.getId())).map(MatchFixture::getCompetition).forEach(pendingLive::add);
            }
            for (String code : pendingLive.stream().limit(MAX_LIVE_SINGLE_PER_TICK).toList()) {
                guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
                pendingLive.remove(code);
                try {
                    // Toi 14 ngay: tran bi doi ngay cung duoc cap nhat gio moi, khong bi goi rieng mai
                    saved += syncCompetition(code, today.minusDays(1), today.plusDays(FUTURE_DAYS), null);
                } catch (Exception ex) {
                    log.warn("Dong bo truc tiep that bai cho giai {}: {}", code, ex.getMessage());
                }
            }
            if (pendingLive.isEmpty()) markDone(LIVE);
        } catch (FootballDataGuard.UpstreamBusy busy) {
            log.info("Het luot goi nguon, ti so truc tiep thu lai o nhip sau.");
        }
        // Co tran vua FINISHED -> cham diem NGAY, khong doi luot cham dinh ky (60 phut)
        if (saved > 0) score();
    }

    /** Ghi cac tran cua lan goi gop vao match_fixture, gom id da thay. Cung cua so ngay voi lan goi tung giai. */
    private int saveCombined(MatchesApiResponse response, LocalDate today, Set<Long> seen) {
        if (response == null || response.matches() == null) return 0;
        int count = 0;
        for (MatchesApiResponse.Match m : response.matches()) {
            String code = m.competition() == null ? null : m.competition().code();
            if (!COMPETITIONS.contains(code) || LocalDate.parse(m.utcDate().substring(0, 10)).isAfter(today.plusDays(1))) continue;
            repository.save(toEntity(code, m));
            seen.add(m.id());
            count++;
        }
        return count;
    }

    private void markDone(String job) {
        Instant at = Instant.now();
        lastSync.put(job, at);
        store.recordSync(job, at);
    }

    private void score() {
        try {
            scoringService.scoreFinishedMatches();
        } catch (Exception ex) {
            log.warn("Cham diem ngay sau dong bo that bai: {}", ex.getMessage());
        }
    }

    /**
     * Sua cac tran "da qua gio nhung status van la chua xong" (SCHEDULED/TIMED/IN_PLAY/PAUSED), moi 6 gio.
     *
     * Tinh huong xay ra khi dong bo bi gian doan ngay luc tran dien ra (vd DB het quota) va
     * tran da troi ra khoi cua so cua dong bo lich (PAST_DAYS = 2 ngay) truoc khi kip cap nhat ->
     * ket trang thai cu mai mai, keo theo du doan khong bao gio duoc cham diem.
     *
     * Quet {@link #REPAIR_PAST_DAYS} ngay gan nhat; CHI goi API khi that su con tran ket. Endpoint gop chi nhan 10 ngay nen
     * o day van goi tung giai.
     */
    @Scheduled(
            initialDelayString = "${app.sync.repair-initial-delay-ms:90000}",
            fixedDelayString = "${app.sync.tick-ms:60000}")
    public synchronized void repairUnfinishedPastMatches() {
        start();
        if (!repairDue()) return;
        runAlone(() -> {
            if (repairDue()) repair();
        });
    }

    private boolean repairDue() {
        return !pendingRepair.isEmpty() || isOlder(lastSync.get(REPAIR), Instant.now(), repairIntervalMs);
    }

    private void repair() {
        if (pendingRepair.isEmpty()) {
            Instant now = Instant.now();
            // Toi 3 gio truoc: tran dang da thi syncLive lo, khong phai tran ket
            pendingRepair.addAll(repository.findCompetitionsWithMatchesAround(
                    LIVE_STATUSES, now.minus(Duration.ofDays(REPAIR_PAST_DAYS)), now.minus(LIVE_LOOKBACK)));
        }
        LocalDate today = LocalDate.now();
        int saved = 0;
        for (String code : pendingRepair.stream().limit(MAX_REPAIR_PER_TICK).toList()) {
            try {
                guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
                pendingRepair.remove(code);
                saved += syncCompetition(code, today.minusDays(REPAIR_PAST_DAYS), today.plusDays(1), null);
            } catch (FootballDataGuard.UpstreamBusy busy) {
                break; // con trong pendingRepair, nhip sau lam tiep
            } catch (Exception ex) {
                log.warn("Sua tran cu that bai cho giai {}: {}", code, ex.getMessage());
            }
        }
        if (pendingRepair.isEmpty()) markDone(REPAIR);
        if (saved > 0) {
            log.info("Sua trang thai tran cu: cap nhat {} tran.", saved);
            score();
        }
    }

    /**
     * Keo tran cua mot giai ve DB. Neu kickoffSink khac null thi gom them gio bong lan
     * cua tung tran vao do (dong bo lich dung de nap cache cong tac live). Noi goi phai xin luot truoc (guard.acquireScheduled).
     */
    private int syncCompetition(String code, LocalDate from, LocalDate to, List<Instant> kickoffSink) {
        MatchesApiResponse response = client.getMatches(code, from, to);
        if (response == null || response.matches() == null) {
            return 0;
        }
        // Dong bo day du (14 ngay truoc -> 14 ngay toi): dung luon cho tab Lich thi dau va Ket qua. Loi o day khong duoc lam hong dong bo.
        if (kickoffSink != null) {
            try {
                matchesService.rememberUpcoming(code, response);
                matchesService.rememberResults(code, response);
            } catch (RuntimeException ex) {
                log.warn("Khong dua duoc lich thi dau giai {} vao cache: {}", code, ex.getMessage());
            }
        }

        int count = 0;
        // match_fixture giu dung cua so cu: cham diem / ti so truc tiep khong doi vi lan goi rong hon
        String first = LocalDate.now().minusDays(PAST_DAYS).toString();
        String last = LocalDate.now().plusDays(FUTURE_DAYS + 1).toString();
        for (MatchesApiResponse.Match m : response.matches()) {
            if (kickoffSink != null && (m.utcDate().compareTo(first) < 0 || m.utcDate().compareTo(last) >= 0)) continue;
            repository.save(toEntity(code, m));
            if (kickoffSink != null) {
                try {
                    kickoffSink.add(Instant.parse(m.utcDate()));
                } catch (Exception ignore) {
                    // utcDate hong -> bo qua tran do khoi cache, khong lam vo ca me dong bo
                }
            }
            count++;
        }
        if (kickoffSink != null) {
            Instant at = Instant.now();
            lastSync.put(code, at);
            store.recordSync(code, at); // chi ghi khi moi tran da vao match_fixture
        }
        return count;
    }

    /**
     * BAY GIO co roi vao khung "dang co bong lan" cua tran nao khong - xet trong RAM.
     * Cua so moi tran: [kickoff - LOOKAHEAD, kickoff + LOOKBACK], trung voi dieu kien
     * loc o syncLiveCompetitions.
     */
    private boolean isLiveWindowNow(Instant now) {
        // Chua tung nap lich (vua khoi dong) -> dong bo cho an toan, dung bo lo tran dang da.
        if (!kickoffsLoaded) {
            return true;
        }
        for (Instant kickoff : kickoffs) {
            if (now.isAfter(kickoff.minus(LIVE_LOOKAHEAD)) && now.isBefore(kickoff.plus(LIVE_LOOKBACK))) {
                return true;
            }
        }
        return false;
    }

    private MatchFixture toEntity(String code, MatchesApiResponse.Match m) {
        // save() se update neu id da ton tai (upsert theo khoa tu nhien).
        MatchFixture fixture = repository.findById(m.id()).orElseGet(() -> new MatchFixture(m.id()));

        fixture.setCompetition(code);
        fixture.setUtcDate(Instant.parse(m.utcDate()));
        fixture.setStatus(m.status());
        fixture.setMatchday(m.matchday());

        fixture.setHomeTeamId(m.homeTeam().id());
        fixture.setHomeTeam(m.homeTeam().name());
        fixture.setHomeCrest(m.homeTeam().crest());

        fixture.setAwayTeamId(m.awayTeam().id());
        fixture.setAwayTeam(m.awayTeam().name());
        fixture.setAwayCrest(m.awayTeam().crest());

        if (m.score() != null && m.score().fullTime() != null) {
            fixture.setHomeScore(m.score().fullTime().home());
            fixture.setAwayScore(m.score().fullTime().away());
        }

        fixture.setUpdatedAt(Instant.now());
        return fixture;
    }
}
