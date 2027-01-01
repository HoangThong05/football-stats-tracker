package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.ApiQuotaTracker;
import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.client.dto.ScorersApiResponse;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.controller.GlobalExceptionHandler;
import com.hoangthong.footballtracker.controller.ScorersController;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/**
 * Doi giai / tab lien tuc voi cache trong: het 8 luot / 60 s cua nguoi dung -> /api/scorers/PD tra 503 upstream_busy
 * (khong phai bao tri). Phan hoi phai noi khi nao thu lai duoc, va request trung khoa dong thoi chi ton MOT luot.
 */
class RapidSwitchQuotaTest {

    private static final AtomicLong CLOCK = new AtomicLong(10_000_000);
    private static final AtomicInteger UPSTREAM = new AtomicInteger();
    /** Header X-Requests-Available-Minute gia lap, nhu nguon that bao sau moi lan goi. */
    private static final List<ApiQuotaTracker.Snapshot> HEADERS = new CopyOnWriteArrayList<>();

    private static void upstreamCall() {
        CLOCK.addAndGet(200); // phan hoi ve sau luc gui
        HEADERS.add(new ApiQuotaTracker.Snapshot(Math.max(0, 10 - UPSTREAM.incrementAndGet()), Instant.ofEpochMilli(CLOCK.get())));
    }

    private static ApiQuotaTracker.Snapshot lowest(Instant since) {
        return HEADERS.stream().filter(h -> !h.seenAt().isBefore(since))
                .min(Comparator.comparing(ApiQuotaTracker.Snapshot::remaining)).orElse(null);
    }
    private AnnotationConfigApplicationContext ctx;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        UPSTREAM.set(0);
        HEADERS.clear();
        ctx = new AnnotationConfigApplicationContext(Config.class);
        mvc = MockMvcBuilders.standaloneSetup(new ScorersController(ctx.getBean(ScorersService.class)))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
    }

    @AfterEach
    void close() { ctx.close(); }

    private MockHttpServletResponse scorers(String code) throws Exception {
        return mvc.perform(get("/api/scorers/" + code)).andReturn().getResponse();
    }

    @Test
    void het_luot_thi_503_upstream_busy_kem_retry_after_dung_luc_co_luot_lai() throws Exception {
        StandingsService standings = ctx.getBean(StandingsService.class);
        MatchesService matches = ctx.getBean(MatchesService.class);
        for (String c : List.of("PL", "PD", "BL1", "SA")) {           // 8 luot trong 8 giay
            standings.getStandings(c, null);
            CLOCK.addAndGet(1_000);
            matches.getUpcoming(c);
            CLOCK.addAndGet(1_000);
        }
        MockHttpServletResponse busy = scorers("PD");
        assertThat(busy.getStatus()).isEqualTo(503);
        assertThat(busy.getContentAsString()).isEqualTo("{\"message\":\"upstream_busy\"}");
        assertThat(busy.getHeader("X-Maintenance")).isNull();
        assertThat(UPSTREAM.get()).isEqualTo(8);                        // bi tu choi thi khong goi ra ngoai

        int wait = Integer.parseInt(busy.getHeader("Retry-After"));
        assertThat(wait).isBetween(52, 61);                             // tinh ca so con lai football-data vua bao
        CLOCK.addAndGet((wait - 1) * 1_000L);
        assertThat(scorers("PD").getStatus()).isEqualTo(503);           // khong bao du ra: som hon 1 giay van chua co luot
        CLOCK.addAndGet(1_000);
        assertThat(scorers("PD").getStatus()).isEqualTo(200);           // cho dung chung do la duoc, mot lan goi
        assertThat(UPSTREAM.get()).isEqualTo(9);
    }

    @Test
    void request_trung_khoa_dong_thoi_chi_ton_mot_luot() throws Exception {
        var pool = Executors.newFixedThreadPool(6);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Integer>> all = new ArrayList<>();
        for (int i = 0; i < 6; i++) all.add(pool.submit(() -> { go.await(); return scorers("PD").getStatus(); }));
        go.countDown();
        for (Future<Integer> f : all) assertThat(f.get()).isEqualTo(200);
        pool.shutdown();
        assertThat(UPSTREAM.get()).isEqualTo(1);
    }

    @Configuration
    @EnableCaching
    static class Config {
        @Bean CacheManager cacheManager(FootballDataGuard guard) { return new CacheConfig(30, 200, 168).cacheManager(guard, com.hoangthong.footballtracker.config.FootballDataStore.NONE); }
        @Bean FootballDataGuard guard() { return new FootballDataGuard(CLOCK::get, RapidSwitchQuotaTest::lowest, UpstreamQuota.ALONE); }
        @Bean FootballDataClient client() {
            FootballDataClient c = mock(FootballDataClient.class);
            when(c.getStandings(anyString(), any())).thenAnswer(i -> { upstreamCall(); return new StandingsApiResponse(null,
                    List.of(new StandingsApiResponse.StandingBlock("LEAGUE", "TOTAL", List.of())), null); });
            when(c.getMatches(anyString(), any(), any())).thenAnswer(i -> { upstreamCall(); return new MatchesApiResponse(List.of()); });
            var scorer = new ScorersApiResponse.Scorer(new ScorersApiResponse.Player(1, "A", "X"),
                    new StandingsApiResponse.Team(2, "T", "T", "T", null), 1, 1, 0, 0);
            ScorersApiResponse scorers = new ScorersApiResponse(List.of(scorer), null);
            when(c.getScorers(anyString(), any())).thenAnswer(i -> { upstreamCall(); Thread.sleep(150); return scorers; });
            return c;
        }
        @Bean StandingsService standings(FootballDataClient c, FootballDataGuard g) { return new StandingsService(c, g); }
        @Bean MatchesService matches(FootballDataClient c, FootballDataGuard g) { return new MatchesService(c, g); }
        @Bean ScorersService scorers(FootballDataClient c, FootballDataGuard g) { return new ScorersService(c, g); }
    }
}
