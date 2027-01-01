package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.MatchDetailApiResponse;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.PersistedResult;
import com.hoangthong.footballtracker.dto.MatchDetailDto;
import com.hoangthong.footballtracker.dto.MatchDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

@Service
public class MatchesService {

    private static final Logger log = LoggerFactory.getLogger(MatchesService.class);

    /** Cua so ngay: ket qua 14 ngay qua, lich 14 ngay toi. */
    private static final int WINDOW_DAYS = 14;

    // Tran sap dien ra: SCHEDULED (chua co gio chinh thuc) hoac TIMED (da chot gio).
    private static final Set<String> UPCOMING_STATUSES = Set.of("SCHEDULED", "TIMED");

    private final FootballDataClient client;

    private final FootballDataGuard guard;

    public MatchesService(FootballDataClient client, FootballDataGuard guard) {
        this.client = client;
        this.guard = guard;
    }

    /**
     * Goi football-data.org va doi loi ha tang thanh 503 co thong diep doc duoc.
     *
     * Khong bat thi RestClientException chui thang ra ngoai thanh 500 tran trui, frontend
     * chi hien "Loi 500" - nguoi dung tuong web hong trong khi that ra chi la nguon du lieu
     * dang chan (goi free gioi han 10 request/phut, vuot la 429).
     *
     * Co y KHONG tra ve danh sach rong nhu StandingsService: rong nghia la "khong co tran
     * nao", sai han voi "chua lay duoc". Dau mua giai ma bao khong co tran la danh lua.
     */
    private MatchesApiResponse fetchMatches(String competitionCode, LocalDate from, LocalDate to) {
        // SR-06: giai ngoai 6 giai -> cung loi nhu khi nguon tu choi, nhung khong ton luot goi
        if (!guard.allowsCompetition(competitionCode)) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Nguon du lieu dang qua tai hoac tam gian doan. Thu lai sau it phut.");
        }
        guard.acquireCore();
        try {
            MatchesApiResponse response = client.getMatches(competitionCode, from, to);
            if (response == null || response.matches() == null) throw new RestClientException("Phan hoi tran dau thieu du lieu");
            return response;
        } catch (RestClientException ex) {
            log.warn("Khong lay duoc tran cua giai {} ({} -> {}): {}", competitionCode, from, to, ex.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Nguon du lieu dang qua tai hoac tam gian doan. Thu lai sau it phut.",
                    ex);
        }
    }

    /**
     * matches: du lieu tra ve nguyen JSON body.
     * fetchedAt: luc THUC SU goi football-data.org, gan vao header (xem MatchesController).
     *
     * Vi ca ban ghi nay nam trong cache, moc thoi gian dong bang lai - cac lan doc cache
     * sau van tra dung gio goi that, dung thu can de hien "Cap nhat luc HH:mm".
     * Khong boc vao body vi frontend dang doc thang mang tu response.json().
     */
    public record Result(List<MatchDto> matches, Instant fetchedAt) implements PersistedResult {

        /** Rong trong khi ban cu con tran dang le phai co mat (sap da, hoac vua da xong va con trong cua so) -> bat thuong. */
        @Override
        public String rejectOver(PersistedResult old) {
            if (!matches.isEmpty() || !(old instanceof Result o)) return null;
            String now = Instant.now().toString();
            String oldest = LocalDate.now().minusDays(WINDOW_DAYS - 1).toString();
            return o.matches.stream().anyMatch(m -> m.utcDate().compareTo("FINISHED".equals(m.status()) ? oldest : now) > 0)
                    ? "danh sach tran rong" : null;
        }

        /** Lich lay tu lau: bo nhung tran da qua gio bong lan, khong hien chung la "sap da". */
        public Result withoutStarted(Instant now) {
            return new Result(matches.stream().filter(m -> Instant.parse(m.utcDate()).isAfter(now)).toList(), fetchedAt);
        }
    }

    /** Lich thi dau: hom nay -> 14 ngay toi, sap xep tran gan nhat len dau. */
    @Cacheable(value = CacheConfig.MATCHES_CACHE, key = "'UPCOMING:' + #competitionCode", sync = true)
    public Result getUpcoming(String competitionCode) {
        log.info("CACHE MISS -> goi football-data.org lay lich thi dau giai: {}", competitionCode);

        LocalDate today = LocalDate.now();
        return upcomingFrom(fetchMatches(competitionCode, today, today.plusDays(WINDOW_DAYS + 1)));
    }

    /*
     * Ngay cuoi: endpoint gop /matches cua nguon KHONG tinh ngay dateTo (kiem 2027-01-01: thieu tran dung ngay do); endpoint theo giai
     * chua chung minh duoc. Nen luon hoi du mot ngay roi cat lai dung cua so o day -> khong mat tran o bien.
     */
    private static String lastUpcomingDay() {
        return LocalDate.now().plusDays(WINDOW_DAYS).toString();
    }

    /**
     * Job dong bo moi gio (MatchSyncService) tai mot lan 14 ngay truoc -> 14 ngay toi: dua luon vao cache lich va ket qua,
     * nguoi dung khoi phai goi nguon lan nua cho cung du lieu.
     */
    @CachePut(value = CacheConfig.MATCHES_CACHE, key = "'UPCOMING:' + #competitionCode")
    public Result rememberUpcoming(String competitionCode, MatchesApiResponse synced) {
        String today = LocalDate.now().toString();   // utcDate dang ISO -> so chuoi la so ngay
        return upcomingFrom(new MatchesApiResponse(synced.matches().stream()
                .filter(m -> m.utcDate().compareTo(today) >= 0).toList()));
    }

    /** Nhu rememberUpcoming, cho tab Ket qua. */
    @CachePut(value = CacheConfig.MATCHES_CACHE, key = "'RESULTS:' + #competitionCode")
    public Result rememberResults(String competitionCode, MatchesApiResponse synced) {
        return resultsFrom(synced);
    }

    private static Result upcomingFrom(MatchesApiResponse response) {
        List<MatchDto> matches = response.matches().stream()
                .filter(m -> UPCOMING_STATUSES.contains(m.status()))
                .filter(m -> m.utcDate().substring(0, 10).compareTo(lastUpcomingDay()) <= 0)
                .sorted(Comparator.comparing(MatchesApiResponse.Match::utcDate))
                .map(MatchesService::toDto)
                .toList();

        return new Result(matches, Instant.now());
    }

    /** Ket qua: 14 ngay qua -> hom nay, tran moi da xong len dau. */
    @Cacheable(value = CacheConfig.MATCHES_CACHE, key = "'RESULTS:' + #competitionCode", sync = true)
    public Result getResults(String competitionCode) {
        log.info("CACHE MISS -> goi football-data.org lay ket qua giai: {}", competitionCode);

        LocalDate today = LocalDate.now();
        return resultsFrom(fetchMatches(competitionCode, today.minusDays(WINDOW_DAYS), today.plusDays(1)));
    }

    private static Result resultsFrom(MatchesApiResponse response) {
        List<MatchDto> matches = response.matches().stream()
                .filter(m -> "FINISHED".equals(m.status()))
                .sorted(Comparator.comparing(MatchesApiResponse.Match::utcDate).reversed())
                .map(MatchesService::toDto)
                .toList();

        return new Result(matches, Instant.now());
    }

    /** Ban cua nguon luc fetchedAt; trang thai / ti so dang dien ra do MatchDetailService ghep tu match_fixture. */
    public record Detail(MatchDetailDto match, Instant fetchedAt) implements PersistedResult {

        /** Lay sau khi tran da xong han (6 gio sau gio bong lan) thi khong con gi doi: khong ton luot lam moi nua. */
        @Override
        public Duration freshFor(Duration cacheTtl) {
            boolean settled = "FINISHED".equals(match.status())
                    && fetchedAt.isAfter(Instant.parse(match.utcDate()).plus(Duration.ofHours(6)));
            return settled ? Duration.ofDays(30) : cacheTtl;
        }

        @Override
        public String rejectOver(PersistedResult old) {
            return null;
        }
    }

    public record History(List<MatchDto> matches, Instant fetchedAt) implements PersistedResult {

        @Override
        public String rejectOver(PersistedResult old) {
            return matches.isEmpty() && old instanceof History o && !o.matches.isEmpty() ? "lich su tran rong" : null;
        }
    }

    /** Chi tiet 1 tran: gio da/hiep 1, san van dong, trong tai, ten giai day du. */
    @Cacheable(value = CacheConfig.MATCH_DETAIL_CACHE, key = "#matchId", sync = true)
    public Detail getMatchDetail(long matchId) {
        log.info("CACHE MISS -> goi football-data.org lay chi tiet tran: {}", matchId);
        String key = "match:" + matchId;
        guard.acquireDetail(key);
        MatchDetailApiResponse r;
        try {
            r = client.getMatchDetail(matchId);
        } catch (org.springframework.web.client.HttpClientErrorException.NotFound
                 | org.springframework.web.client.HttpClientErrorException.Forbidden ex) {
            guard.rememberMissing(key); // ma tran khong ton tai / ngoai goi -> lan sau khong ton luot
            throw ex;
        } catch (RestClientException ex) {
            throw FootballDataGuard.unavailable(ex); // 429, 5xx, mang: 503 nhu lich / ket qua, khong phai 500
        }
        if (r == null) throw FootballDataGuard.unavailable(null);
        Instant fetchedAt = Instant.now();

        Integer homeScore = null;
        Integer awayScore = null;
        Integer homeHalfScore = null;
        Integer awayHalfScore = null;
        if (r.score() != null) {
            if (r.score().fullTime() != null) {
                homeScore = r.score().fullTime().home();
                awayScore = r.score().fullTime().away();
            }
            if (r.score().halfTime() != null) {
                homeHalfScore = r.score().halfTime().home();
                awayHalfScore = r.score().halfTime().away();
            }
        }

        List<String> referees = r.referees() == null
                ? List.of()
                : r.referees().stream().map(MatchDetailApiResponse.Referee::name).toList();

        return new Detail(new MatchDetailDto(
                r.id(),
                r.utcDate(),
                r.status(),
                r.matchday(),
                r.stage(),
                r.competition() != null ? r.competition().name() : null,
                r.competition() != null ? r.competition().code() : null,
                r.competition() != null ? r.competition().emblem() : null,
                r.venue(),
                r.homeTeam().id(),
                r.homeTeam().name(),
                r.homeTeam().crest(),
                r.awayTeam().id(),
                r.awayTeam().name(),
                r.awayTeam().crest(),
                homeScore,
                awayScore,
                homeHalfScore,
                awayHalfScore,
                referees
        ), fetchedAt);
    }

    /**
     * Moi tran da xong trong mot nam cua mot doi (moi giai). Luu theo DOI chu khong theo cap: mot lan goi tra loi doi dau cua
     * doi nay voi MOI doi thu (MatchDetailService.headToHead loc ra).
     */
    @Cacheable(value = CacheConfig.HISTORY_CACHE, key = "#teamId", sync = true)
    public History getTeamHistory(long teamId) {
        log.info("CACHE MISS -> goi football-data.org lay lich su tran cua doi: {}", teamId);

        // football-data.org khong cong khai gioi han khoang ngay toi da cho endpoint nay;
        // dung 1 nam (~1 mua giai) de vua bat duoc it nhat 1 lan doi dau, vua tranh bi tu choi vi khoang qua rong.
        String key = "h2h:" + teamId;
        guard.acquireDetail(key);
        LocalDate today = LocalDate.now();
        MatchesApiResponse response;
        try {
            response = client.getTeamMatches(teamId, today.minusYears(1), today);
        } catch (org.springframework.web.client.HttpClientErrorException.NotFound
                 | org.springframework.web.client.HttpClientErrorException.Forbidden ex) {
            guard.rememberMissing(key);
            throw ex;
        } catch (RestClientException ex) {
            throw FootballDataGuard.unavailable(ex);
        }
        if (response == null || response.matches() == null) throw FootballDataGuard.unavailable(null);

        return new History(response.matches().stream()
                .filter(m -> "FINISHED".equals(m.status()))
                .map(MatchesService::toDto)
                .toList(), Instant.now());
    }

    private static MatchDto toDto(MatchesApiResponse.Match m) {
        Integer homeScore = null;
        Integer awayScore = null;
        if (m.score() != null && m.score().fullTime() != null) {
            homeScore = m.score().fullTime().home();
            awayScore = m.score().fullTime().away();
        }
        return new MatchDto(
                m.id(),
                m.utcDate(),
                m.status(),
                m.matchday(),
                m.stage(),
                m.homeTeam().id(),
                m.homeTeam().name(),
                m.homeTeam().crest(),
                m.awayTeam().id(),
                m.awayTeam().name(),
                m.awayTeam().crest(),
                homeScore,
                awayScore
        );
    }
}
