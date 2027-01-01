package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.ApiQuotaTracker;
import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * SR-06: han muc football-data DUNG CHUNG 10 request / 60 s cho nguoi dung va cron. Upstream gia lap dem moi lan goi
 * that su qua guard theo dong ho gia; vuot 10 trong 60 s = "429". Moi kich ban phai co 0 lan vuot.
 */
class SR06SharedQuotaTest {

    private final AtomicLong clock = new AtomicLong(10_000_000);
    private final AtomicReference<ApiQuotaTracker.Snapshot> header = new AtomicReference<>(null);
    private FootballDataGuard guard;
    /** Upstream gia lap: moc cac lan goi + so lan vuot han muc chung. */
    private final ArrayDeque<Long> upstream = new ArrayDeque<>();
    private int overQuota;

    @BeforeEach
    void setUp() {
        guard = new FootballDataGuard(clock::get,
                since -> { var h = header.get(); return h != null && !h.seenAt().isBefore(since) ? h : null; }, UpstreamQuota.ALONE);
    }

    private synchronized void upstreamCall() {
        long now = clock.get();
        while (!upstream.isEmpty() && upstream.peekFirst() <= now - 60_000) upstream.pollFirst();
        upstream.addLast(now);
        if (upstream.size() > FootballDataGuard.UPSTREAM_LIMIT) overQuota++;
    }

    private boolean userCore() {
        try { guard.acquireCore(); upstreamCall(); return true; } catch (ResponseStatusException e) { return false; }
    }

    private boolean userDetail(String key) {
        try { guard.acquireDetail(key); upstreamCall(); return true; } catch (ResponseStatusException e) { return false; }
    }

    private boolean live() {
        try { guard.acquireScheduled(FootballDataGuard.Priority.LIVE); upstreamCall(); return true; } catch (ResponseStatusException e) { return false; }
    }

    @Test
    void k1_nhieu_request_core_va_detail_dong_thoi_khong_vuot_phan_cua_nguoi_dung() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(32);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Boolean>> fs = new ArrayList<>();
        for (int i = 0; i < 64; i++) {
            int k = i;
            fs.add(pool.submit(() -> { go.await(); return k % 2 == 0 ? userCore() : userDetail("team:" + k); }));
        }
        go.countDown();
        int ok = 0;
        for (Future<Boolean> f : fs) if (f.get()) ok++;
        pool.shutdown();
        // 64 request cung luc: chi 8 duoc goi (10 - 2 de danh cho cron), con lai 503 ngay, khong ra ngoai
        assertThat(ok).isEqualTo(FootballDataGuard.UPSTREAM_LIMIT - FootballDataGuard.SCHEDULED_RESERVE);
        assertThat(upstream).hasSize(8);
        assertThat(overQuota).isZero();
    }

    @Test
    void k2_khach_dung_het_phan_thi_ti_so_truc_tiep_van_con_2_luot_va_khong_bao_gio_vuot() {
        int users = 0;
        for (int i = 0; i < 40; i++) if (userCore() || userDetail("match:" + i)) users++;
        assertThat(users).isEqualTo(8);
        int live = 0;
        for (int c = 0; c < 6; c++) if (live()) live++;      // 2 luot de danh; het thi bo nhip, KHONG cho va KHONG goi vuot
        assertThat(live).isEqualTo(2);
        clock.addAndGet(60_001);
        assertThat(live()).isTrue();
        for (int i = 0; i < 40; i++) userCore();            // khach tiep tuc spam trong luc / sau dong bo
        assertThat(overQuota).isZero();
    }

    @Test
    void k3_khoi_dong_lanh_khong_co_header_van_gioi_han_bang_cua_so_noi_bo() {
        header.set(null);
        int ok = 0;
        for (int i = 0; i < 20; i++) if (userCore()) ok++;
        assertThat(ok).isEqualTo(8);
        assertThat(overQuota).isZero();
    }

    @Test
    void k4_header_ve_muon_hoac_cu_chi_siet_them_khong_bao_gio_noi_long() {
        // Khoa con bi dung o noi khac (vd script local): football-data bao con 3 -> nguoi dung chi duoc them 1
        header.set(new ApiQuotaTracker.Snapshot(3, Instant.ofEpochMilli(clock.get())));
        int ok = 0;
        for (int i = 0; i < 10; i++) if (userCore()) ok++;
        assertThat(ok).isEqualTo(1);
        // Header cu hon 60 s -> bo qua, quay ve cua so noi bo
        clock.addAndGet(61_000);
        ok = 0;
        for (int i = 0; i < 10; i++) if (userCore()) ok++;
        assertThat(ok).isEqualTo(8);
        // Sai thu tu: ApiQuotaTracker giu lan bao THAP nhat trong 60 s, khong phai lan ve sau cung
        ApiQuotaTracker tracker = new ApiQuotaTracker();
        tracker.record(9);
        tracker.record(2);
        tracker.record(8); // response cu ve muon
        assertThat(tracker.lowestSince(Instant.now().minusSeconds(60)).remaining()).isEqualTo(2);
    }

    @Test
    void k5_het_cua_so_thi_duyet_binh_thuong_tro_lai() {
        for (int i = 0; i < 20; i++) userCore();
        assertThat(userCore()).isFalse();
        clock.addAndGet(60_001);
        int ok = 0;
        for (int i = 0; i < 8; i++) if (userCore()) ok++;
        assertThat(ok).isEqualTo(8);   // ngan sach nhom CORE cung da hoi day sau 60 s
        assertThat(overQuota).isZero();
    }

    @Test
    void k6_cache_trung_va_nho_khong_ton_tai_khong_ton_luot() {
        // Nho "khong ton tai": khong ton luot
        guard.rememberMissing("team:42");
        for (int i = 0; i < 50; i++) {
            assertThatThrownBy(() -> guard.acquireDetail("team:42")).isInstanceOf(ResponseStatusException.class)
                    .extracting(e -> ((ResponseStatusException) e).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        }
        int ok = 0;
        for (int i = 0; i < 8; i++) if (userCore()) ok++;
        assertThat(ok).isEqualTo(8); // cua so con nguyen 8 luot

        // Cache trung (Spring @Cacheable that): 20 lan doc BXH -> 1 lan goi, 1 luot
        try (var ctx = new AnnotationConfigApplicationContext(CacheConfigForTest.class)) {
            FootballDataClient client = ctx.getBean(FootballDataClient.class);
            when(client.getStandings(anyString(), any())).thenReturn(new StandingsApiResponse(null,
                    List.of(new StandingsApiResponse.StandingBlock("LEAGUE", "TOTAL", List.of())), null));
            StandingsService standings = ctx.getBean(StandingsService.class);
            for (int i = 0; i < 20; i++) standings.getStandings("PL", null);
            verify(client, times(1)).getStandings("PL", null);
            assertThat(ctx.getBean(AtomicInteger.class).get()).isEqualTo(1);
        }
    }

    @Configuration
    @EnableCaching
    static class CacheConfigForTest {
        @Bean ConcurrentMapCacheManager cacheManager() { return new ConcurrentMapCacheManager(); }
        @Bean FootballDataClient client() { return mock(FootballDataClient.class); }
        @Bean AtomicInteger admissions() { return new AtomicInteger(); }
        @Bean FootballDataGuard guard(AtomicInteger admissions) {
            return new FootballDataGuard() {
                @Override public void acquireCore() { super.acquireCore(); admissions.incrementAndGet(); }
            };
        }
        @Bean StandingsService standingsService(FootballDataClient client, FootballDataGuard guard) { return new StandingsService(client, guard); }
    }
}
