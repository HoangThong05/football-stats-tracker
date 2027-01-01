package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.PersistedResult;
import com.hoangthong.footballtracker.dto.StandingRow;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;

import java.time.Instant;
import java.util.List;

@Service
public class StandingsService {

    private static final Logger log = LoggerFactory.getLogger(StandingsService.class);

    private final FootballDataClient client;

    private final FootballDataGuard guard;

    public StandingsService(FootballDataClient client, FootballDataGuard guard) {
        this.client = client;
        this.guard = guard;
    }

    /**
     * @param season nam bat dau mua giai (vd 2025 = mua 2025/26) - null = "mua hien tai"
     *               (tu chon boi football-data.org, xem SeasonLabel).
     * @Cacheable: lan dau goi se chay ham nay va luu ket qua vao cache "standings"
     * theo key la ma giai dau + mua. Cac lan sau (trong 30 phut) se lay tu cache,
     * KHONG goi lai football-data.org. sync: request trung khoa cung luc cung chi goi nguon mot lan.
     */
    @Cacheable(value = CacheConfig.STANDINGS_CACHE, key = "#competitionCode + ':' + #season", sync = true)
    public Result getStandings(String competitionCode, Integer season) {
        log.info("CACHE MISS -> goi football-data.org cho giai: {} (season={})", competitionCode, season);
        // SR-06: giai / mua ngoai pham vi -> dung ket qua "khong co du lieu" nhu khi nguon tu choi, nhung khong ton luot goi
        if (!guard.allowsCompetition(competitionCode) || !guard.allowsSeason(season)) {
            return new Result(List.of(), season != null ? SeasonLabel.ofStartYear(season) : null, null, Instant.now());
        }
        guard.acquireCore();

        StandingsApiResponse response;
        try {
            response = client.getStandings(competitionCode, season);
            if (response == null || response.standings() == null) throw new RestClientException("Phan hoi BXH thieu du lieu");
            SeasonLabel.requireSeason(season, response.season());
        } catch (RestClientException ex) {
            // Loi tam thoi cua nguon: bao loi, KHONG luu bang rong vao cache 30 phut
            if (!FootballDataGuard.meansNoData(ex)) throw FootballDataGuard.unavailable(ex);
            // Vd chon mua qua cu ma football-data.org khong co du lieu -> coi nhu rong,
            // khong de loi 500 lan ra frontend.
            log.warn("Khong lay duoc bang xep hang giai {} (season={}): {}", competitionCode, season, ex.getMessage());
            return new Result(
                    List.of(), season != null ? SeasonLabel.ofStartYear(season) : null, null, Instant.now());
        }

        // football-data.org tra ve nhieu block (TOTAL / HOME / AWAY). Ta chi lay TOTAL.
        StandingsApiResponse.StandingBlock total = response.standings().stream()
                .filter(block -> "TOTAL".equalsIgnoreCase(block.type()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(
                        "Khong tim thay bang xep hang TOTAL cho giai " + competitionCode));

        List<StandingRow> rows = total.table().stream()
                .map(e -> new StandingRow(
                        e.position(),
                        e.team().id(),
                        e.team().name(),
                        e.team().crest(),
                        e.playedGames(),
                        e.won(),
                        e.draw(),
                        e.lost(),
                        e.goalsFor(),
                        e.goalsAgainst(),
                        e.goalDifference(),
                        e.points(),
                        e.form()
                ))
                .toList();

        String seasonLabel;
        if (season != null) {
            // Nguoi dung da chon mua tuong minh -> biet chac chan, khong can doan.
            seasonLabel = SeasonLabel.ofStartYear(season);
        } else {
            boolean anyDataPlayed = rows.stream().anyMatch(r -> r.playedGames() > 0);
            seasonLabel = SeasonLabel.of(response.season(), anyDataPlayed);
        }
        String seasonStart = response.season() != null ? response.season().startDate() : null;
        return new Result(rows, seasonLabel, seasonStart, Instant.now());
    }

    /**
     * rows: du lieu tra ve nguyen JSON body.
     * seasonLabel + seasonStart + fetchedAt: gan vao header (xem StandingsController) chu
     * KHONG boc chung vao body - frontend dang doc thang mang tu response.json(), doi thanh
     * object se lam vo StandingsTable, CompareTeams va moi cho khac dung du lieu nay.
     *
     * fetchedAt la luc THUC SU goi football-data.org. Vi ca Result nay nam trong cache,
     * moc do dong bang lai va cac lan doc cache sau van tra dung gio goi that - do chinh
     * la thu can hien "Cap nhat luc HH:mm", chu khong phai gio cua request hien tai.
     */
    public record Result(List<StandingRow> rows, String seasonLabel, String seasonStart, Instant fetchedAt) implements PersistedResult {

        /** Cung mua ma rong hoac it doi hon ban dang co -> bat thuong. Sang mua moi (nhan khac) thi duoc. */
        @Override
        public String rejectOver(PersistedResult old) {
            return old instanceof Result o && rows.size() < o.rows.size() && SeasonLabel.sameOrUnknown(seasonLabel, o.seasonLabel)
                    ? "BXH con " + rows.size() + " / " + o.rows.size() + " doi" : null;
        }

        @Override
        public boolean storable() {
            return !rows.isEmpty() || seasonLabel != null;
        }
    }
}
