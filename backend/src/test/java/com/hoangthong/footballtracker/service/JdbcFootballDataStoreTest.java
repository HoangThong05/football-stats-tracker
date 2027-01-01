package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.dto.StandingRow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Chay voi PostgreSQL that, CHI mot database tam tren may (da chay db/2027-01-01-football-data-cache.sql), khong bao gio Neon:
 * FDC_TEST_PORT=5499 mvn test -Dtest=JdbcFootballDataStoreTest
 */
@EnabledIfEnvironmentVariable(named = "FDC_TEST_PORT", matches = "\\d+")
class JdbcFootballDataStoreTest {

    private final JdbcTemplate jdbc = new JdbcTemplate(new DriverManagerDataSource(
            "jdbc:postgresql://localhost:" + System.getenv("FDC_TEST_PORT") + "/postgres", "postgres", ""));
    private final Instant t0 = Instant.now().truncatedTo(ChronoUnit.MICROS);

    private JdbcFootballDataStore store() {
        return new JdbcFootballDataStore(jdbc, Jackson2ObjectMapperBuilder.json().build(), new FootballDataGuard());
    }

    private static StandingsService.Result table(int points, Instant at) {
        return new StandingsService.Result(List.of(new StandingRow(1, 1, "Đội", null, 1, 1, 0, 0, 1, 0, 1, points, null)), "2026/27", "2026-08-21", at);
    }

    @BeforeEach
    void empty() { jdbc.update("DELETE FROM football_data_cache"); }

    @Test
    void ghi_roi_doc_lai_nguyen_ven_ban_cu_khong_de_ban_moi() {
        store().save(CacheConfig.STANDINGS_CACHE, "PL:null", table(5, t0));
        store().save(CacheConfig.STANDINGS_CACHE, "PL:null", table(4, t0.minusSeconds(60)));
        assertThat(store().load(CacheConfig.STANDINGS_CACHE, "PL:null")).isEqualTo(table(5, t0));
        assertThat(store().load(CacheConfig.STANDINGS_CACHE, "PL:2025")).isNull();
    }

    @Test
    void nhieu_ban_backend_ghi_cung_luc_thi_ban_moi_nhat_thang() throws Exception {
        try (var pool = Executors.newFixedThreadPool(16)) {
            var order = new java.util.ArrayList<>(IntStream.rangeClosed(1, 200).boxed().toList());
            java.util.Collections.shuffle(order);
            for (var f : order.stream().map(i -> pool.submit(() ->
                    store().save(CacheConfig.STANDINGS_CACHE, "PL:null", table(i, t0.plusMillis(i))))).toList()) f.get();
        }
        assertThat(store().load(CacheConfig.STANDINGS_CACHE, "PL:null")).isEqualTo(table(200, t0.plusMillis(200)));
    }

    @Test
    void payload_hong_hoac_khac_phien_ban_thi_bo_qua() {
        store().save(CacheConfig.STANDINGS_CACHE, "PL:null", table(5, t0));
        jdbc.update("UPDATE football_data_cache SET payload = '{hong'");
        assertThat(store().load(CacheConfig.STANDINGS_CACHE, "PL:null")).isNull();
        jdbc.update("UPDATE football_data_cache SET payload = '{}', payload_version = 99");
        assertThat(store().load(CacheConfig.STANDINGS_CACHE, "PL:null")).isNull();
    }

    @Test
    void ghi_lan_dong_bo_va_thieu_bang_thi_khong_nem_loi() {
        store().recordSync("PL", t0);
        assertThat(store().lastSyncs()).containsEntry("PL", t0).hasSize(1);
        jdbc.execute("ALTER TABLE football_data_cache RENAME TO fdc_x");
        try {
            JdbcFootballDataStore s = store();
            assertThat(s.load(CacheConfig.STANDINGS_CACHE, "PL:null")).isNull();
            s.save(CacheConfig.STANDINGS_CACHE, "PL:null", table(1, t0));
            assertThat(s.lastSyncs()).isEmpty();
        } finally {
            jdbc.execute("ALTER TABLE fdc_x RENAME TO football_data_cache");
        }
    }

    @Test
    void chi_tiet_chi_luu_doi_va_tran_co_trong_match_fixture_va_don_ban_qua_han() {
        jdbc.execute("CREATE TABLE IF NOT EXISTS match_fixture (id bigint PRIMARY KEY, competition varchar(255), utc_date timestamptz, "
                + "status varchar(255), home_team_id bigint NOT NULL, away_team_id bigint NOT NULL, updated_at timestamptz)");
        jdbc.update("INSERT INTO match_fixture (id, competition, utc_date, status, home_team_id, away_team_id, updated_at) "
                + "VALUES (990001, 'PL', now(), 'TIMED', 990011, 990012, now()) ON CONFLICT DO NOTHING");
        try {
            jdbc.update("INSERT INTO football_data_cache VALUES ('TEAM:1', 'TEAM', '{}', 1, now() - interval '9 days')");
            var history = new MatchesService.History(List.of(), t0);
            JdbcFootballDataStore s = store();
            s.save(CacheConfig.HISTORY_CACHE, 990012L, history);
            s.save(CacheConfig.HISTORY_CACHE, 123456789L, history);
            assertThat(s.load(CacheConfig.HISTORY_CACHE, 990012L)).isEqualTo(history);
            var team = new TeamService.Result(new com.hoangthong.footballtracker.dto.TeamDetailDto(990011, "A", null, 1900, "V", null, null, "C",
                    List.of(new com.hoangthong.footballtracker.dto.TeamDetailDto.PlayerDto(1, "P", "GK", "X", null, null, 20))), t0);
            s.save(CacheConfig.TEAMS_CACHE, 990011L, team);
            assertThat(s.load(CacheConfig.TEAMS_CACHE, 990011L)).isEqualTo(team);
            s.save(CacheConfig.MATCH_DETAIL_CACHE, 5L, DetailCacheTest.detail(5, t0, "TIMED", t0));
            s.save(CacheConfig.MATCH_DETAIL_CACHE, 990001L, DetailCacheTest.detail(990001, t0, "TIMED", t0));
            assertThat(s.load(CacheConfig.MATCH_DETAIL_CACHE, 990001L)).isEqualTo(DetailCacheTest.detail(990001, t0, "TIMED", t0));
            assertThat(jdbc.queryForList("SELECT cache_key FROM football_data_cache ORDER BY 1", String.class))
                    .containsExactly("H2H:990012", "MATCH:990001", "TEAM:990011");
        } finally {
            jdbc.update("DELETE FROM match_fixture WHERE id = 990001");
        }
    }
}
