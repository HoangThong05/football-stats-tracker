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
}
