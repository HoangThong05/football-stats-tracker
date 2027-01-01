package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.StaleCache;
import com.hoangthong.footballtracker.dto.MatchDetailDto;
import com.hoangthong.footballtracker.dto.MatchDto;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;

/**
 * Trang chi tiet tran va doi dau = ban luu cua nguon (MatchesService, co the cu) + match_fixture (ban dong bo ti so truc tiep).
 * Trang thai, gio va ti so luon lay tu ben MOI hon, nen ban luu cu khong bao gio hien mot tran dang da thanh "sap da".
 * CHI DOC match_fixture: cham diem du doan khong phu thuoc gi vao day.
 */
@Service
public class MatchDetailService {

    private static final Logger log = LoggerFactory.getLogger(MatchDetailService.class);
    private static final Set<String> NOT_OVER = Set.of("SCHEDULED", "TIMED", "IN_PLAY", "PAUSED");
    private static final Duration UNTRACKED_MAX_AGE = Duration.ofMinutes(30);
    /** Ten giai dung nhu nguon ghi. */
    private static final Map<String, String> COMPETITION_NAMES = Map.of("PL", "Premier League", "PD", "Primera Division",
            "BL1", "Bundesliga", "SA", "Serie A", "FL1", "Ligue 1", "CL", "UEFA Champions League");

    private final MatchesService matches;
    private final MatchFixtureRepository fixtures;
    private final CacheManager caches;

    public MatchDetailService(MatchesService matches, MatchFixtureRepository fixtures, CacheManager caches) {
        this.matches = matches;
        this.fixtures = fixtures;
        this.caches = caches;
    }

    public MatchDetailDto getMatch(long id) {
        MatchesService.Detail detail;
        try {
            detail = matches.getMatchDetail(id);
        } catch (ResponseStatusException ex) {
            if (ex.getStatusCode() != HttpStatus.SERVICE_UNAVAILABLE) throw ex;
            // Chua co ban day du va nguon dang ban: hien phan da dong bo, thieu thi de trong. Khong luu, lan xem sau lai hoi nguon.
            return fixture(id).map(MatchDetailService::fromFixture).orElseThrow(() -> ex);
        }
        MatchDetailDto m = detail.match();
        Optional<MatchFixture> fixture = fixture(id);
        if (fixture.isPresent()) {
            return fixture.get().getUpdatedAt().isAfter(detail.fetchedAt()) ? overlay(m, fixture.get()) : m;
        }
        // Tran ngoai pham vi dong bo: khong co gi de sua mot ban cu noi sai rang tran chua xong (ban moi dang duoc lay o nen)
        Instant now = Instant.now();
        if (NOT_OVER.contains(m.status()) && Instant.parse(m.utcDate()).isBefore(now)
                && detail.fetchedAt().isBefore(now.minus(UNTRACKED_MAX_AGE))) {
            throw FootballDataGuard.unavailable(null);
        }
        return m;
    }

    /** 5 tran gan nhat giua hai doi trong mot nam. Mot ban luu lich su cua MOT trong hai doi la du. */
    public List<MatchDto> headToHead(long a, long b) {
        long lo = Math.min(a, b), hi = Math.max(a, b);
        long holder = savedHistoryAt(lo) == null && savedHistoryAt(hi) != null ? hi : lo;
        MatchesService.History history = matches.getTeamHistory(holder);

        String oldest = LocalDate.now().minusYears(1).toString();
        Map<Long, MatchDto> found = new HashMap<>();
        for (MatchDto m : history.matches()) {
            if (between(m, a, b) && m.utcDate().compareTo(oldest) >= 0) found.put(m.id(), m);
        }
        // Tran vua xong sau luc lay lich su: da co trong match_fixture
        for (MatchFixture f : safely(() -> fixtures.findFinishedBetween(a, b), List.<MatchFixture>of())) {
            MatchDto saved = found.get(f.getId());
            if (f.getUtcDate().toString().compareTo(oldest) < 0) continue;
            if (saved == null || f.getUpdatedAt().isAfter(history.fetchedAt())) {
                found.put(f.getId(), toDto(f, saved == null ? null : saved.stage()));
            }
        }
        return found.values().stream().sorted(Comparator.comparing(MatchDto::utcDate).reversed()).limit(5).toList();
    }

    /** Luc lay ban lich su dang giu cua doi nay (bo nho hoac database), null = chua co. */
    Instant savedHistoryAt(long teamId) {
        return ((StaleCache) caches.getCache(CacheConfig.HISTORY_CACHE)).savedAt(teamId);
    }

    private static boolean between(MatchDto m, long a, long b) {
        return m.homeTeamId() == a && m.awayTeamId() == b || m.homeTeamId() == b && m.awayTeamId() == a;
    }

    private Optional<MatchFixture> fixture(long id) {
        return safely(() -> fixtures.findById(id), Optional.empty());
    }

    /** Database loi thi van hien ban dang co trong bo nho. */
    private static <T> T safely(Supplier<T> query, T otherwise) {
        try {
            return query.get();
        } catch (RuntimeException ex) {
            log.warn("Khong doc duoc match_fixture cho trang chi tiet: {}", ex.getMessage());
            return otherwise;
        }
    }

    private static MatchDetailDto overlay(MatchDetailDto m, MatchFixture f) {
        return new MatchDetailDto(m.id(), f.getUtcDate().toString(), f.getStatus(), m.matchday(), m.stage(),
                m.competition(), m.competitionCode(), m.competitionEmblem(), m.venue(),
                m.homeTeamId(), m.homeTeam(), m.homeCrest(), m.awayTeamId(), m.awayTeam(), m.awayCrest(),
                f.getHomeScore(), f.getAwayScore(), m.homeHalfScore(), m.awayHalfScore(), m.referees());
    }

    private static MatchDetailDto fromFixture(MatchFixture f) {
        return new MatchDetailDto(f.getId(), f.getUtcDate().toString(), f.getStatus(), f.getMatchday(), null,
                COMPETITION_NAMES.get(f.getCompetition()), f.getCompetition(), null, null,
                f.getHomeTeamId(), f.getHomeTeam(), f.getHomeCrest(), f.getAwayTeamId(), f.getAwayTeam(), f.getAwayCrest(),
                f.getHomeScore(), f.getAwayScore(), null, null, List.of());
    }

    private static MatchDto toDto(MatchFixture f, String stage) {
        return new MatchDto(f.getId(), f.getUtcDate().toString(), f.getStatus(), f.getMatchday(), stage,
                f.getHomeTeamId(), f.getHomeTeam(), f.getHomeCrest(), f.getAwayTeamId(), f.getAwayTeam(), f.getAwayCrest(),
                f.getHomeScore(), f.getAwayScore());
    }
}
