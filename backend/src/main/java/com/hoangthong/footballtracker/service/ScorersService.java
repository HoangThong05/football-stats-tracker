package com.hoangthong.footballtracker.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.ScorersApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.PersistedResult;
import com.hoangthong.footballtracker.dto.ScorerDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Service
public class ScorersService {

    private static final Logger log = LoggerFactory.getLogger(ScorersService.class);

    private final FootballDataClient client;

    private final FootballDataGuard guard;

    /**
     * Giai vua biet mua tu dong la rong. Het luot ngay truoc lan goi du phong thi lan hoi lai di thang toi mua du phong,
     * khong ton them mot luot cho cau tra loi da biet (neu khong, moi lan hoi lai deu het luot o dung cho nay).
     */
    private final Cache<String, Boolean> autoSeasonEmpty = Caffeine.newBuilder().expireAfterWrite(Duration.ofMinutes(2)).build();

    public ScorersService(FootballDataClient client, FootballDataGuard guard) {
        this.client = client;
        this.guard = guard;
    }

    /**
     * @param requestedSeason nam bat dau mua giai nguoi dung chon tuong minh (vd 2024 = mua
     *                        2024/25), null = "mua hien tai" (tu dong, co retry - xem duoi).
     */
    // sync: nhieu request trung khoa cung luc -> mot lan goi nguon, cac request con lai cho ket qua do
    @Cacheable(value = CacheConfig.SCORERS_CACHE, key = "#competitionCode + ':' + #requestedSeason", sync = true)
    public Result getScorers(String competitionCode, Integer requestedSeason) {
        log.info("CACHE MISS -> goi football-data.org lay vua pha luoi giai: {} (season={})",
                competitionCode, requestedSeason);
        // SR-06: giai / mua ngoai pham vi -> ket qua rong nhu truoc, khong ton luot goi
        if (!guard.allowsCompetition(competitionCode) || !guard.allowsSeason(requestedSeason)) {
            return new Result(List.of(), requestedSeason != null ? SeasonLabel.ofStartYear(requestedSeason) : null);
        }

        ScorersApiResponse response = null;
        Integer fallbackSeasonYear = null;
        if (requestedSeason != null || autoSeasonEmpty.getIfPresent(competitionCode) == null) {
            guard.acquireCore();
            try {
                response = client.getScorers(competitionCode, requestedSeason);
                if (response != null) SeasonLabel.requireSeason(requestedSeason, response.season());
            } catch (RestClientException ex) {
                // Loi tam thoi cua nguon: bao loi, KHONG luu danh sach rong vao cache, khong goi them lan du phong
                // (400 o mua tu dong: nguon tung tra vay khi mua moi chua mo -> van thu mua du phong, lan do quyet dinh ket qua)
                boolean tryFallback = requestedSeason == null && ex instanceof HttpClientErrorException http
                        && http.getStatusCode().value() == 400;
                if (!tryFallback && !FootballDataGuard.meansNoData(ex)) throw FootballDataGuard.unavailable(ex);
                if (requestedSeason != null) {
                    // Nguoi dung da chon mua cu the (vd qua cu, khong co du lieu) -> coi nhu rong.
                    log.warn("Khong lay duoc vua pha luoi giai {} cho season={}: {}",
                            competitionCode, requestedSeason, ex.getMessage());
                    return new Result(List.of(), SeasonLabel.ofStartYear(requestedSeason));
                }
                log.warn("Loi khi lay vua pha luoi giai {} (mua tu dong): {}", competitionCode, ex.getMessage());
            }
        }

        /*
         * "Mua hien tai" tu dong cua football-data.org co the tro toi mua CHUA co du lieu
         * vua pha luoi. Khi do ho tra ve 1 trong 2 kieu: nem loi, HOAC 200 kem danh sach RONG.
         * Ca hai deu phai thu lai, neu khong se xay ra canh Bang xep hang hien mua 2025/26
         * con Vua pha luoi lai hien mua 2026/27 rong tuech - cung 1 giai ma lech mua.
         */
        boolean emptyAuto = requestedSeason == null
                && (response == null || response.scorers() == null || response.scorers().isEmpty());
        if (emptyAuto) {
            autoSeasonEmpty.asMap().putIfAbsent(competitionCode, Boolean.TRUE); // khong gia han khi hoi lai
            fallbackSeasonYear = SeasonLabel.likelyCurrentSeasonStartYear(LocalDate.now());
            log.info("Vua pha luoi giai {} rong o mua tu dong -> thu lai voi season={}",
                    competitionCode, fallbackSeasonYear);
            guard.acquireCore(); // cung la mot lan goi ra ngoai -> cung phai xin luot
            try {
                response = client.getScorers(competitionCode, fallbackSeasonYear);
                if (response != null) SeasonLabel.requireSeason(fallbackSeasonYear, response.season());
            } catch (RestClientException ex2) {
                if (!FootballDataGuard.meansNoData(ex2)) throw FootballDataGuard.unavailable(ex2);
                log.warn("Van khong lay duoc vua pha luoi giai {} du da chi dinh season={}: {}",
                        competitionCode, fallbackSeasonYear, ex2.getMessage());
                return new Result(List.of(), null);
            }
        }

        if (response == null || response.scorers() == null) {
            return new Result(List.of(), null);
        }

        List<ScorerDto> result = new ArrayList<>();
        int rank = 1;
        for (ScorersApiResponse.Scorer s : response.scorers()) {
            result.add(new ScorerDto(
                    rank++,
                    s.player().id(),
                    s.player().name(),
                    s.player().nationality(),
                    s.team().id(),
                    s.team().name(),
                    s.team().crest(),
                    s.playedMatches(),
                    s.goals(),
                    s.assists()
            ));
        }

        String seasonLabel;
        if (requestedSeason != null) {
            seasonLabel = SeasonLabel.ofStartYear(requestedSeason);
        } else if (fallbackSeasonYear != null) {
            seasonLabel = SeasonLabel.ofStartYear(fallbackSeasonYear);
        } else {
            boolean anyDataPlayed = result.stream().anyMatch(s -> s.playedMatches() != null && s.playedMatches() > 0);
            seasonLabel = SeasonLabel.of(response.season(), anyDataPlayed);
        }
        return new Result(result, seasonLabel);
    }

    /** scorers: du lieu tra ve nguyen JSON body; seasonLabel, fetchedAt (luc THUC SU goi nguon): gan vao header (xem ScorersController). */
    public record Result(List<ScorerDto> scorers, String seasonLabel, Instant fetchedAt) implements PersistedResult {
        Result(List<ScorerDto> scorers, String seasonLabel) {
            this(scorers, seasonLabel, Instant.now());
        }

        /** Cung mua ma dang co nguoi ghi ban lai thanh rong -> bat thuong. */
        @Override
        public String rejectOver(PersistedResult old) {
            return old instanceof Result o && scorers.isEmpty() && !o.scorers.isEmpty()
                    && SeasonLabel.sameOrUnknown(seasonLabel, o.seasonLabel) ? "vua pha luoi rong" : null;
        }

        @Override
        public boolean storable() {
            return !scorers.isEmpty() || seasonLabel != null;
        }
    }
}
