package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.ScorersApiResponse;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Loi nguon (429, 5xx, mat mang) khong duoc luu cache thanh "rong"; rong that (200 rong, 404 "does not exist" cua mua) van luu.
 * Lan goi du phong theo mua cua vua pha luoi cung phai xin luot goi.
 */
class UpstreamFailureCacheTest {

    private static final AtomicLong CLOCK = new AtomicLong(10_000_000);
    private static final int SEASON = SeasonLabel.likelyCurrentSeasonStartYear(LocalDate.now());
    private static final ScorersApiResponse EMPTY = new ScorersApiResponse(List.of(), null);
    private static final ScorersApiResponse ONE = new ScorersApiResponse(List.of(new ScorersApiResponse.Scorer(
            new ScorersApiResponse.Player(1, "A", "X"), new StandingsApiResponse.Team(2, "T", "T", "T", null), 1, 1, 0, 0)), null);
    private static final StandingsApiResponse TABLE = new StandingsApiResponse(null,
            List.of(new StandingsApiResponse.StandingBlock("LEAGUE", "TOTAL", List.of())), null);

    private AnnotationConfigApplicationContext ctx;
    private FootballDataClient client;
    private FootballDataGuard guard;
    private ScorersService scorers;
    private StandingsService standings;

    @BeforeEach
    void setUp() {
        ctx = new AnnotationConfigApplicationContext(Config.class);
        client = ctx.getBean(FootballDataClient.class);
        guard = ctx.getBean(FootballDataGuard.class);
        scorers = ctx.getBean(ScorersService.class);
        standings = ctx.getBean(StandingsService.class);
    }

    @AfterEach
    void close() { ctx.close(); }

    private static HttpClientErrorException http(HttpStatus status, String message) {
        return HttpClientErrorException.create(status, status.getReasonPhrase(), null, ("{\"message\":\"" + message + "\"}").getBytes(), null);
    }

    /** Noi dung that cua football-data.org. */
    private static HttpClientErrorException noSeason() {
        return http(HttpStatus.NOT_FOUND, "The resource you are looking for does not exist.");
    }

    static Stream<RestClientException> failures() {
        return Stream.of(http(HttpStatus.FORBIDDEN, "The resource you are looking for is restricted and apparently not within your permissions. Please check your subscription."),
                http(HttpStatus.NOT_FOUND, "Not Found"), // 404 khong phai cua nguon
                new HttpClientErrorException(HttpStatus.TOO_MANY_REQUESTS), new HttpServerErrorException(HttpStatus.BAD_GATEWAY),
                new HttpClientErrorException(HttpStatus.UNAUTHORIZED), new ResourceAccessException("timeout"));
    }

    private static ResponseStatusException error(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        ResponseStatusException e = catchThrowableOfType(call, ResponseStatusException.class);
        assertThat(e).isNotNull();
        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        return e;
    }

    @ParameterizedTest
    @MethodSource("failures")
    void vua_pha_luoi_loi_nguon_khong_bi_luu_va_khong_goi_du_phong(RestClientException failure) {
        when(client.getScorers("PD", null)).thenThrow(failure).thenReturn(ONE);
        assertThat(error(() -> scorers.getScorers("PD", null)).getHeaders()).isEmpty(); // khong hen gio -> giao dien khong tu goi lai
        verify(client, never()).getScorers(anyString(), anyInt());
        assertThat(scorers.getScorers("PD", null).scorers()).hasSize(1);                // nguon song lai la co du lieu ngay
    }

    @ParameterizedTest
    @MethodSource("failures")
    void bang_xep_hang_loi_nguon_khong_bi_luu(RestClientException failure) {
        when(client.getStandings("PD", null)).thenThrow(failure).thenReturn(TABLE);
        error(() -> standings.getStandings("PD", null));
        assertThat(standings.getStandings("PD", null).rows()).isEmpty();
        verify(client, times(2)).getStandings("PD", null);
    }

    @Test
    void loi_nguon_o_mua_chon_va_o_lan_du_phong_cung_khong_bi_luu() {
        when(client.getScorers("PD", SEASON - 1)).thenThrow(new HttpServerErrorException(HttpStatus.BAD_GATEWAY)).thenReturn(ONE);
        error(() -> scorers.getScorers("PD", SEASON - 1));
        assertThat(scorers.getScorers("PD", SEASON - 1).scorers()).hasSize(1);

        when(client.getScorers("SA", null)).thenReturn(EMPTY);
        when(client.getScorers("SA", SEASON)).thenThrow(new HttpServerErrorException(HttpStatus.BAD_GATEWAY)).thenReturn(ONE);
        error(() -> scorers.getScorers("SA", null));
        assertThat(scorers.getScorers("SA", null).scorers()).hasSize(1);
    }

    @Test
    void rong_that_van_duoc_luu() {
        when(client.getScorers(eq("PL"), any())).thenReturn(EMPTY);                                              // 200 rong
        when(client.getScorers(eq("CL"), any())).thenThrow(noSeason()); // mua khong co du lieu
        when(client.getStandings(anyString(), any())).thenThrow(noSeason());
        for (int i = 0; i < 3; i++) {
            assertThat(scorers.getScorers("PL", null).scorers()).isEmpty();
            assertThat(scorers.getScorers("CL", SEASON - 1).scorers()).isEmpty();
            assertThat(standings.getStandings("PL", SEASON - 1).rows()).isEmpty();
        }
        verify(client, times(1)).getScorers("PL", null);
        verify(client, times(1)).getScorers("PL", SEASON);
        verify(client, times(1)).getScorers("CL", SEASON - 1);
        verify(client, times(1)).getStandings("PL", SEASON - 1);
    }

    @Test
    void khoa_api_sai_tra_400_khong_bi_luu_thanh_rong() {
        HttpClientErrorException badKey = http(HttpStatus.BAD_REQUEST, "Your API token is invalid.");
        when(client.getScorers(anyString(), any())).thenThrow(badKey);
        when(client.getStandings(anyString(), any())).thenThrow(badKey);
        for (int i = 0; i < 2; i++) {
            error(() -> scorers.getScorers("PD", null));
            error(() -> scorers.getScorers("PD", SEASON - 1));
            error(() -> standings.getStandings("PD", null));
        }
        verify(client, times(2)).getStandings("PD", null);
        verify(client, times(2)).getScorers("PD", SEASON - 1);
    }

    @Test
    void lan_goi_du_phong_ton_mot_luot_va_het_luot_thi_khong_goi_ra_ngoai() {
        when(client.getScorers(anyString(), isNull())).thenReturn(EMPTY);
        when(client.getScorers(anyString(), anyInt())).thenReturn(ONE);
        for (int i = 0; i < 7; i++) guard.acquireCore();                    // con dung 1 luot

        ResponseStatusException busy = error(() -> scorers.getScorers("PD", null));
        assertThat(busy.getReason()).isEqualTo("upstream_busy");
        verify(client, times(1)).getScorers("PD", null);
        verify(client, never()).getScorers(anyString(), anyInt());

        // Hoi lai dung hen: chi con goi mua du phong, khong ton them luot cho mua tu dong vua biet la rong
        CLOCK.addAndGet(Long.parseLong(busy.getHeaders().getFirst("Retry-After")) * 1_000);
        assertThat(scorers.getScorers("PD", null).scorers()).hasSize(1);
        verify(client, times(1)).getScorers("PD", null);
        verify(client, times(1)).getScorers("PD", SEASON);
    }

    @Test
    void binh_thuong_bon_giai_can_du_phong_ton_dung_8_luot() {
        when(client.getScorers(anyString(), isNull())).thenReturn(EMPTY);
        when(client.getScorers(anyString(), anyInt())).thenReturn(ONE);
        for (String c : List.of("PL", "PD", "BL1", "SA")) assertThat(scorers.getScorers(c, null).scorers()).hasSize(1);
        assertThat(error(() -> scorers.getScorers("CL", null)).getReason()).isEqualTo("upstream_busy");
        verify(client, times(8)).getScorers(anyString(), any());
    }

    @Configuration
    @EnableCaching
    static class Config {
        @Bean CacheManager cacheManager(FootballDataGuard guard) { return new CacheConfig(30, 200, 168).cacheManager(guard, com.hoangthong.footballtracker.config.FootballDataStore.NONE); }
        @Bean FootballDataGuard guard() { return new FootballDataGuard(CLOCK::get, since -> null, UpstreamQuota.ALONE); }
        @Bean FootballDataClient client() { return mock(FootballDataClient.class); }
        @Bean StandingsService standings(FootballDataClient c, FootballDataGuard g) { return new StandingsService(c, g); }
        @Bean ScorersService scorers(FootballDataClient c, FootballDataGuard g) { return new ScorersService(c, g); }
    }
}
