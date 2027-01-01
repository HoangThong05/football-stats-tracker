package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.config.FootballDataStore;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Nap san trang chi tiet bang luot THUA, moi nhip toi da mot lan goi (StartupFill goi, sau muc BXH / vua pha luoi cua nhip do):
 * - doi bong: mot lan goi cho ca giai, moi giai 24 gio mot lan (6 luot / ngay cho moi trang doi);
 * - doi dau: lich su cua MOT trong hai doi, cho cac tran +-14 ngay, gan gio hien tai truoc; co roi thi sau 3 ngay moi lay lai.
 * Khong co viec thi khong cham database. Chi tiet tran khong can nap san: da co match_fixture do (MatchDetailService).
 */
@Component
public class DetailFill {

    private static final Logger log = LoggerFactory.getLogger(DetailFill.class);
    private static final String TEAMS = "TEAMS:";
    private static final String LEASE = "detail-fill";
    private static final Duration TEAMS_EVERY = Duration.ofHours(24);
    private static final Duration HISTORY_EVERY = Duration.ofDays(3);
    private static final Duration PLAN_EVERY = Duration.ofHours(6);
    private static final Duration PAUSE_AFTER_FAILURE = Duration.ofMinutes(10);
    private static final Duration AROUND = Duration.ofDays(14);

    private record Pair(long home, long away) {
    }

    private final TeamService teams;
    private final MatchesService matches;
    private final MatchDetailService details;
    private final MatchFixtureRepository fixtures;
    private final FootballDataStore store;
    private final FootballDataGuard guard;
    private final JobLease lease;

    private final Map<String, Instant> teamsAt = new HashMap<>();
    private final Deque<Pair> pairs = new ArrayDeque<>();
    private Instant plannedAt = Instant.EPOCH;
    private Instant pausedUntil = Instant.EPOCH;

    public DetailFill(TeamService teams, MatchesService matches, MatchDetailService details, MatchFixtureRepository fixtures,
                      FootballDataStore store, FootballDataGuard guard, JobLease lease) {
        this.teams = teams;
        this.matches = matches;
        this.details = details;
        this.fixtures = fixtures;
        this.store = store;
        this.guard = guard;
        this.lease = lease;
    }

    public synchronized void fillNext() {
        Instant now = Instant.now();
        boolean teamsDue = dueLeague(now) != null;
        // Ca giai trong mot luot (20 trang doi) dang gia hon moi lan lam moi: dung muc USER, 2 luot cua ti so truc tiep van con nguyen
        if (now.isBefore(pausedUntil) || !guard.hasSpare(teamsDue ? FootballDataGuard.Priority.USER : FootballDataGuard.Priority.BACKGROUND)) return;
        if (!teamsDue && pairs.isEmpty() && now.isBefore(plannedAt.plus(PLAN_EVERY))) return;
        if (!lease.tryAcquire(LEASE, Duration.ofMinutes(2))) return;
        try {
            // Cam quyen roi moi doc lai: ban backend kia co the vua lam xong
            if (teamsDue) store.lastSyncs().forEach((k, at) -> { if (k.startsWith(TEAMS)) teamsAt.put(k.substring(TEAMS.length()), at); });
            String league = dueLeague(now);
            if (league != null) fillTeams(league, now);
            else fillHistory(now);
        } catch (FootballDataGuard.UpstreamBusy busy) {
            log.debug("Het luot thua, nhip sau nap tiep chi tiet.");
        } catch (RuntimeException ex) {
            pausedUntil = now.plus(PAUSE_AFTER_FAILURE);
            log.warn("Nap san chi tiet loi, nghi 10 phut: {}", ex.getMessage());
        } finally {
            lease.release(LEASE);
        }
    }

    private String dueLeague(Instant now) {
        return MatchSyncService.COMPETITIONS.stream()
                .filter(c -> !teamsAt.getOrDefault(c, Instant.EPOCH).isAfter(now.minus(TEAMS_EVERY))).findFirst().orElse(null);
    }

    private void fillTeams(String league, Instant now) {
        List<TeamService.Result> all = teams.fetchLeague(league);
        for (TeamService.Result r : all) teams.remember(r.team().id(), r);
        teamsAt.put(league, now);
        store.recordSync(TEAMS + league, now);
        log.info("Da nap {} doi cua giai {} bang mot lan goi.", all.size(), league);
    }

    private void fillHistory(Instant now) {
        if (pairs.isEmpty() && !now.isBefore(plannedAt.plus(PLAN_EVERY))) plan(now);
        while (!pairs.isEmpty()) {
            Pair p = pairs.peek();
            if (!recent(p.home(), now) && !recent(p.away(), now)) {
                try {
                    // Da co ban cu thi lenh nay tra ngay ban cu va lam moi o nen
                    matches.getTeamHistory(p.home());
                } catch (FootballDataGuard.UpstreamBusy busy) {
                    throw busy;   // giu lai trong hang doi
                } catch (RuntimeException ex) {
                    pairs.poll(); // mot doi bi nguon tu choi khong duoc chan ca hang
                    throw ex;
                }
                pairs.poll();
                return;
            }
            pairs.poll();
        }
    }

    private boolean recent(long teamId, Instant now) {
        Instant at = details.savedHistoryAt(teamId);
        return at != null && at.isAfter(now.minus(HISTORY_EVERY));
    }

    private void plan(Instant now) {
        List<MatchFixture> near = fixtures.findByUtcDateBetweenOrderByUtcDateAsc(now.minus(AROUND), now.plus(AROUND));
        Set<Long> covered = new HashSet<>();
        near.stream().sorted(Comparator.comparing(f -> Duration.between(f.getUtcDate(), now).abs())).forEach(f -> {
            if (covered.contains(f.getHomeTeamId()) || covered.contains(f.getAwayTeamId())) return;
            covered.add(f.getHomeTeamId());
            pairs.add(new Pair(f.getHomeTeamId(), f.getAwayTeamId()));
        });
        // Lich chua dong bo xong (database trong): 10 phut sau xep lai, khong cho 6 gio
        plannedAt = near.isEmpty() ? now.minus(PLAN_EVERY).plus(PAUSE_AFTER_FAILURE) : now;
    }
}
