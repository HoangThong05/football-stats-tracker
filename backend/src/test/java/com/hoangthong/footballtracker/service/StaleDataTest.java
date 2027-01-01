package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.config.ApiHeaders;
import com.hoangthong.footballtracker.config.StaleCache;
import com.hoangthong.footballtracker.controller.GlobalExceptionHandler;
import com.hoangthong.footballtracker.controller.ScorersController;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.Cache;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

/** Het han (30 phut) thi tra ngay ban cu, lam moi o nen khi con luot; qua 24 gio nua thi thoi; loi khong bao gio thanh du lieu. */
class StaleDataTest {

    private final AtomicLong nanos = new AtomicLong();
    private final AtomicLong millis = new AtomicLong(10_000_000);
    private final Deque<Runnable> background = new ArrayDeque<>();
    private final AtomicInteger calls = new AtomicInteger();
    private FootballDataGuard guard;
    private StaleCache cache;

    @BeforeEach
    void setUp() {
        guard = new FootballDataGuard(millis::get, since -> null, UpstreamQuota.ALONE);
        cache = new StaleCache("t", Duration.ofMinutes(30), Duration.ofHours(24), 200,
                guard::hasSpareUserCall, background::add, nanos::get, com.hoangthong.footballtracker.config.FootballDataStore.NONE);
    }

    private void later(Duration d) {
        nanos.addAndGet(d.toNanos());
        millis.addAndGet(d.toMillis());
    }

    private Callable<String> upstream(String value) {
        return () -> { guard.acquireCore(); calls.incrementAndGet(); return value; };
    }

    private static final Callable<String> BROKEN = () -> { throw new IllegalStateException("429"); };

    private void runBackground() {
        while (!background.isEmpty()) background.poll().run();
    }

    @Test
    void het_han_tra_ngay_ban_cu_va_lam_moi_dung_mot_lan() {
        assertThat(cache.get("PL", upstream("cu"))).isEqualTo("cu");
        later(Duration.ofMinutes(29));
        cache.get("PL", upstream("x"));
        assertThat(background).isEmpty();                       // con han: khong goi gi

        later(Duration.ofMinutes(2));
        for (int i = 0; i < 5; i++) assertThat(cache.get("PL", upstream("moi"))).isEqualTo("cu");
        assertThat(background).hasSize(1);
        assertThat(calls).hasValue(1);
        runBackground();
        assertThat(cache.get("PL", upstream("x"))).isEqualTo("moi");
        assertThat(calls).hasValue(2);
    }

    @Test
    void gan_het_luot_thi_khong_lam_moi_nhung_van_tra_ban_cu() {
        cache.get("PL", upstream("cu"));
        later(Duration.ofMinutes(31));
        for (int i = 0; i < 6; i++) guard.acquireCore();
        assertThat(cache.get("PL", upstream("moi"))).isEqualTo("cu");
        assertThat(background).isEmpty();
        guard.acquireCore();                                    // 2 luot con lai van danh cho cache trong
        guard.acquireCore();

        later(Duration.ofSeconds(61));
        cache.get("PL", upstream("moi"));
        assertThat(background).hasSize(1);
    }

    @Test
    void lam_moi_loi_thi_giu_ban_cu_va_nghi_60_giay() {
        cache.get("PL", upstream("cu"));
        later(Duration.ofMinutes(31));
        cache.get("PL", BROKEN);
        runBackground();
        assertThat(cache.get("PL", BROKEN)).isEqualTo("cu");
        assertThat(background).isEmpty();
        later(Duration.ofSeconds(61));
        cache.get("PL", upstream("moi"));
        runBackground();
        assertThat(cache.get("PL", BROKEN)).isEqualTo("moi");
    }

    @Test
    void qua_24_gio_thi_bo_ban_cu_va_loi_khong_bi_luu() {
        cache.get("PL", upstream("cu"));
        later(Duration.ofHours(24).plusMinutes(31));
        for (int i = 0; i < 2; i++) {
            assertThatThrownBy(() -> cache.get("PL", BROKEN)).isInstanceOf(Cache.ValueRetrievalException.class);
        }
        assertThat(cache.get("PL", upstream("moi"))).isEqualTo("moi");
    }

    @Test
    void cacheable_thuong_va_nut_xoa_cache_cua_admin_khong_thay_ban_cu() {
        cache.put("DETAIL:1", "ti so");
        later(Duration.ofMinutes(31));
        assertThat(cache.get("DETAIL:1")).isNull();
        cache.put("PL", "a");
        cache.clear();
        assertThat(cache.get("PL", upstream("moi"))).isEqualTo("moi");
    }

    @Test
    void lich_thi_dau_dung_lai_ket_qua_dong_bo_khong_goi_nguon() {
        try (var ctx = new AnnotationConfigApplicationContext()) {
            ctx.register(UpstreamFailureCacheTest.Config.class, MatchesService.class);
            ctx.refresh();
            FootballDataClient client = ctx.getBean(FootballDataClient.class);
            MatchesService matches = ctx.getBean(MatchesService.class);
            LocalDate today = LocalDate.now();
            matches.rememberUpcoming("PL", new MatchesApiResponse(List.of(
                    match(1, today.minusDays(1), "TIMED"), match(2, today.plusDays(1), "TIMED"), match(3, today, "FINISHED"))));
            assertThat(matches.getUpcoming("PL").matches()).extracting(m -> m.id()).containsExactly(2L);
            verifyNoInteractions(client);
        }
    }

    private static MatchesApiResponse.Match match(long id, LocalDate day, String status) {
        MatchesApiResponse.Match m = mock(MatchesApiResponse.Match.class, org.mockito.Mockito.RETURNS_DEEP_STUBS);
        when(m.id()).thenReturn(id);
        when(m.utcDate()).thenReturn(day + "T15:00:00Z");
        when(m.status()).thenReturn(status);
        return m;
    }

    @Test
    void phan_hoi_co_gio_lay_du_lieu_va_co_ban_cu() throws Exception {
        ScorersService service = mock(ScorersService.class);
        var mvc = MockMvcBuilders.standaloneSetup(new ScorersController(service))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        Instant old = Instant.now().minus(Duration.ofMinutes(45));
        when(service.getScorers("PL", null)).thenReturn(new ScorersService.Result(List.of(), null, old));
        mvc.perform(get("/api/scorers/PL")).andExpect(header().string(ApiHeaders.DATA_FETCHED_AT, old.toString()))
                .andExpect(header().string(ApiHeaders.DATA_STALE, "true"));
        when(service.getScorers("PL", null)).thenReturn(new ScorersService.Result(List.of(), null));
        mvc.perform(get("/api/scorers/PL")).andExpect(header().doesNotExist(ApiHeaders.DATA_STALE));
    }
}
