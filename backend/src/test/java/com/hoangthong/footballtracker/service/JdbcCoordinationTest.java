package com.hoangthong.footballtracker.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * So dem chung + quyen chay job voi PostgreSQL that. CHI mot database tam tren may (da chay db/2027-01-01-upstream-quota.sql),
 * khong bao gio Neon: FDC_TEST_PORT=5499 mvn test -Dtest=JdbcCoordinationTest
 */
@EnabledIfEnvironmentVariable(named = "FDC_TEST_PORT", matches = "\\d+")
class JdbcCoordinationTest {

    private final DriverManagerDataSource db = new DriverManagerDataSource(
            "jdbc:postgresql://localhost:" + System.getenv("FDC_TEST_PORT") + "/postgres", "postgres", "");
    private final JdbcTemplate jdbc = new JdbcTemplate(db);

    @BeforeEach
    void reset() {
        jdbc.update("UPDATE upstream_quota SET calls = '{}', blocked_until = 'epoch'");
        jdbc.update("DELETE FROM job_lease");
    }

    private int granted(int limit, int tries) {
        int n = 0;
        for (int i = 0; i < tries; i++) if (new JdbcUpstreamQuota(db).tryAcquire(limit).granted()) n++;
        return n;
    }

    @Test
    void nhieu_ban_backend_xin_cung_luc_khong_bao_gio_qua_10() throws Exception {
        for (int round = 0; round < 5; round++) {
            reset();
            CountDownLatch go = new CountDownLatch(1);
            try (var pool = Executors.newFixedThreadPool(40)) {
                List<Future<Boolean>> all = new ArrayList<>();
                for (int i = 0; i < 40; i++) {
                    var backend = new JdbcUpstreamQuota(db);          // moi luong la mot ban backend rieng, khong co bo nho chung
                    all.add(pool.submit(() -> { go.await(); return backend.tryAcquire(10).granted(); }));
                }
                go.countDown();
                int ok = 0;
                for (var f : all) if (f.get()) ok++;
                assertThat(ok).isEqualTo(10);
            }
        }
    }

    @Test
    void muc_uu_tien_va_gio_hen() {
        assertThat(granted(4, 6)).isEqualTo(4);
        assertThat(granted(8, 6)).isEqualTo(4);
        assertThat(granted(10, 6)).isEqualTo(2);
        assertThat(new JdbcUpstreamQuota(db).tryAcquire(10).retryAfterSeconds()).isBetween(60L, 65L);
        // 7 lan goi da qua 65 s -> con 3 trong cua so
        jdbc.update("UPDATE upstream_quota SET calls = ARRAY(SELECT CASE WHEN n <= 7 THEN t - interval '66 seconds' ELSE t END FROM unnest(calls) WITH ORDINALITY x(t, n))");
        assertThat(granted(4, 3)).isEqualTo(1);
        assertThat(granted(10, 9)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT cardinality(calls) FROM upstream_quota", Integer.class)).isEqualTo(10);
    }

    @Test
    void mot_ban_gap_429_thi_moi_ban_deu_ngung_va_khong_bi_rut_ngan() {
        new JdbcUpstreamQuota(db).block(Duration.ofSeconds(90));
        new JdbcUpstreamQuota(db).block(Duration.ofSeconds(5));
        var answer = new JdbcUpstreamQuota(db).tryAcquire(10);
        assertThat(answer.granted()).isFalse();
        assertThat(answer.retryAfterSeconds()).isBetween(85L, 90L);
    }

    @Test
    void thieu_bang_hoac_mat_dong_thi_khong_cho_goi() {
        jdbc.execute("ALTER TABLE upstream_quota RENAME TO uq_x");
        try {
            assertThat(new JdbcUpstreamQuota(db).tryAcquire(10)).isEqualTo(UpstreamQuota.Admission.UNAVAILABLE);
        } finally {
            jdbc.execute("ALTER TABLE uq_x RENAME TO upstream_quota");
        }
        jdbc.update("DELETE FROM upstream_quota");
        assertThat(new JdbcUpstreamQuota(db).tryAcquire(10)).isEqualTo(UpstreamQuota.Admission.UNAVAILABLE);
        jdbc.update("INSERT INTO upstream_quota (id) VALUES (1)");
        var dead = new DriverManagerDataSource("jdbc:postgresql://localhost:1/postgres", "postgres", "");
        assertThat(new JdbcUpstreamQuota(dead).tryAcquire(10)).isEqualTo(UpstreamQuota.Admission.UNAVAILABLE);
        assertThat(new JdbcJobLease(new JdbcTemplate(dead)).tryAcquire("x", Duration.ofMinutes(1))).isFalse();
    }

    @Test
    void quyen_chay_job_chi_mot_ban_giu_va_tu_het_han() {
        var a = new JdbcJobLease(jdbc);
        var b = new JdbcJobLease(jdbc);
        assertThat(a.tryAcquire("x", Duration.ofMinutes(5))).isTrue();
        assertThat(b.tryAcquire("x", Duration.ofMinutes(5))).isFalse();
        b.release("x");                                                 // khong phai chu -> khong tra duoc
        assertThat(b.tryAcquire("x", Duration.ofMinutes(5))).isFalse();
        a.release("x");
        assertThat(b.tryAcquire("x", Duration.ofMinutes(5))).isTrue();
        jdbc.update("UPDATE job_lease SET locked_until = clock_timestamp() - interval '1 second'"); // b chet ngang
        assertThat(a.tryAcquire("x", Duration.ofMinutes(5))).isTrue();
    }
}
