package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.MatchDetailApiResponse;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import com.hoangthong.footballtracker.client.dto.TeamApiResponse;
import com.hoangthong.footballtracker.client.dto.TeamsApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.FootballDataStore;
import com.hoangthong.footballtracker.config.PersistedResult;
import com.hoangthong.footballtracker.controller.GlobalExceptionHandler;
import com.hoangthong.footballtracker.controller.MatchesController;
import com.hoangthong.footballtracker.controller.TeamController;
import com.hoangthong.footballtracker.dto.MatchDetailDto;
import com.hoangthong.footballtracker.dto.MatchDto;
import com.hoangthong.footballtracker.dto.TeamDetailDto;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Package B3: trang chi tiet doi / tran / doi dau duoc luu, tran dang da van dung, loi nguon la 503. */
class DetailCacheTest {

    private final Map<String, PersistedResult> rows = new ConcurrentHashMap<>();
    private final Map<String, Instant> syncs = new ConcurrentHashMap<>();
    private final FootballDataStore db = new FootballDataStore() {
        @Override public PersistedResult load(String cache, Object key) { return rows.get(cache + ":" + key); }
        @Override public void save(String cache, Object key, PersistedResult v) { rows.put(cache + ":" + key, v); }
        @Override public Map<String, Instant> lastSyncs() { return Map.copyOf(syncs); }
        @Override public void recordSync(String c, Instant at) { syncs.put(c, at); }
    };
    private final FootballDataClient client = mock(FootballDataClient.class);
    private final MatchFixtureRepository fixtures = mock(MatchFixtureRepository.class);
    private final AtomicLong clock = new AtomicLong(10_000_000);
    private final FootballDataGuard guard = new FootballDataGuard(clock::get, since -> null, UpstreamQuota.ALONE);
    private final Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    private AnnotationConfigApplicationContext ctx;
    private MatchDetailService details;
    private TeamService teams;
    private MockMvc http;

    @EnableCaching
    static class Caching { }

    @BeforeEach
    void start() {
        ctx = new AnnotationConfigApplicationContext();
        ctx.register(Caching.class);
        ctx.registerBean(FootballDataClient.class, () -> client);
        ctx.registerBean(MatchFixtureRepository.class, () -> fixtures);
        ctx.registerBean(FootballDataGuard.class, () -> guard);
        ctx.registerBean(FootballDataStore.class, () -> db);
        ctx.registerBean(JobLease.class, () -> JobLease.ALWAYS);
        ctx.registerBean(TeamSquadService.class, () -> mock(TeamSquadService.class));
        ctx.registerBean(CacheManager.class, () -> new CacheConfig(30, 200, 168).cacheManager(guard, db));
        ctx.register(MatchesService.class, TeamService.class, MatchDetailService.class, DetailFill.class);
        ctx.refresh();
        details = ctx.getBean(MatchDetailService.class);
        teams = ctx.getBean(TeamService.class);
        http = MockMvcBuilders.standaloneSetup(new MatchesController(ctx.getBean(MatchesService.class), null, details), new TeamController(teams, null))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
    }

    @AfterEach
    void stop() { ctx.close(); }

    private void exhaust() { for (int i = 0; i < 8; i++) guard.acquireCore(); }

    static MatchesService.Detail detail(long id, Instant kickoff, String status, Instant fetchedAt) {
        boolean played = !"TIMED".equals(status);
        return new MatchesService.Detail(new MatchDetailDto(id, kickoff.toString(), status, 3, "LEAGUE", "Premier League", "PL", null, "Sân",
                1, "A", null, 2, "B", null, played ? 1 : null, played ? 0 : null, null, null, List.of("Ref")), fetchedAt);
    }

    private static MatchFixture fixture(long id, Instant kickoff, String status, Integer home, Integer away, Instant updatedAt) {
        MatchFixture f = new MatchFixture(id);
        f.setCompetition("PL"); f.setUtcDate(kickoff); f.setStatus(status); f.setMatchday(3);
        f.setHomeTeamId(1); f.setHomeTeam("A"); f.setAwayTeamId(2); f.setAwayTeam("B");
        f.setHomeScore(home); f.setAwayScore(away); f.setUpdatedAt(updatedAt);
        return f;
    }

    private static MatchDto played(long id, Instant at, long home, long away) {
        return new MatchDto(id, at.toString(), "FINISHED", 1, "S", home, "T" + home, null, away, "T" + away, null, 2, 1);
    }

    private static TeamApiResponse team(long id, int players) {
        return new TeamApiResponse(id, "T" + id, "T" + id, "T", null, 1900, "V", null, null, new TeamApiResponse.Coach("HLV", null),
                IntStream.range(0, players).mapToObj(i -> new TeamApiResponse.Player(i, "P" + i, "GK", "X", null)).toList());
    }

    @Test
    void khoi_dong_lai_luc_het_luot_van_co_ca_ba_trang_khong_goi_nguon() {
        Instant old = now.minus(Duration.ofDays(5));
        rows.put("teams:57", new TeamService.Result(new TeamDetailDto(57, "Đội", null, 1900, "V", null, null, "C", List.of()), old));
        rows.put("matchDetails:9", detail(9, old.minus(Duration.ofDays(1)), "FINISHED", old));
        rows.put("teamHistory:2", new MatchesService.History(List.of(played(1, now.minus(Duration.ofDays(40)), 1, 2)), old));
        exhaust();
        assertThat(teams.getTeam(57).team().name()).isEqualTo("Đội");
        assertThat(details.getMatch(9).referees()).containsExactly("Ref");
        assertThat(details.headToHead(1, 2)).hasSize(1);
        assertThat(details.headToHead(2, 1)).hasSize(1);
        verifyNoInteractions(client);
    }

    @Test
    void qua_7_ngay_thi_khong_hien_nua() {
        rows.put("teams:57", new TeamService.Result(new TeamDetailDto(57, "Đội", null, 1900, "V", null, null, "C", List.of()), now.minus(Duration.ofDays(7).plusHours(1))));
        exhaust();
        assertThatThrownBy(() -> teams.getTeam(57)).isInstanceOf(FootballDataGuard.UpstreamBusy.class);
    }

    @Test
    void ban_luu_cu_noi_sap_da_nhung_tran_dang_da_thi_lay_trang_thai_va_ti_so_dong_bo() {
        Instant kickoff = now.minus(Duration.ofMinutes(50));
        rows.put("matchDetails:9", detail(9, kickoff, "TIMED", now.minus(Duration.ofHours(5))));
        when(fixtures.findById(9L)).thenReturn(Optional.of(fixture(9, kickoff, "IN_PLAY", 2, 1, now.minusSeconds(60))));
        exhaust();
        MatchDetailDto m = details.getMatch(9);
        assertThat(m.status()).isEqualTo("IN_PLAY");
        assertThat(m.homeScore()).isEqualTo(2);
        assertThat(m.awayScore()).isEqualTo(1);
        assertThat(m.venue()).isEqualTo("Sân");
        verify(fixtures, never()).save(any());   // trang chi tiet khong bao gio ghi vao nguon cham diem
    }

    @Test
    void ban_chi_tiet_moi_hon_thi_khong_bi_ban_dong_bo_cu_ghi_de() {
        Instant kickoff = now.minus(Duration.ofHours(2));
        rows.put("matchDetails:9", detail(9, kickoff, "FINISHED", now.minusSeconds(30)));
        when(fixtures.findById(9L)).thenReturn(Optional.of(fixture(9, kickoff, "IN_PLAY", 0, 0, now.minusSeconds(500))));
        assertThat(details.getMatch(9).status()).isEqualTo("FINISHED");
    }

    @Test
    void chua_tung_luu_va_nguon_ban_thi_dung_tran_da_dong_bo_va_khong_luu_ban_thieu() {
        when(fixtures.findById(9L)).thenReturn(Optional.of(fixture(9, now, "IN_PLAY", 1, 1, now)));
        when(client.getMatchDetail(9)).thenThrow(HttpClientErrorException.create(HttpStatus.TOO_MANY_REQUESTS, "x", null, null, null));
        MatchDetailDto m = details.getMatch(9);
        assertThat(m.competition()).isEqualTo("Premier League");
        assertThat(m.homeScore()).isEqualTo(1);
        assertThat(m.referees()).isEmpty();
        assertThat(rows).isEmpty();
        details.getMatch(9);
        verify(client, times(2)).getMatchDetail(9);   // ban thieu khong duoc nho: lan sau hoi lai nguon
    }

    @Test
    void tran_ngoai_dong_bo_ban_cu_noi_chua_xong_thi_khong_hien_sai() {
        rows.put("matchDetails:9", detail(9, now.minus(Duration.ofHours(1)), "TIMED", now.minus(Duration.ofHours(5))));
        exhaust();
        assertThatThrownBy(() -> details.getMatch(9)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void tran_da_xong_han_khong_ton_luot_lam_moi_con_tran_sap_da_thi_co() {
        rows.put("matchDetails:1", detail(1, now.minus(Duration.ofDays(3)), "FINISHED", now.minus(Duration.ofDays(2))));
        rows.put("matchDetails:2", detail(2, now.plus(Duration.ofDays(3)), "TIMED", now.minus(Duration.ofDays(2))));
        details.getMatch(1);
        details.getMatch(2);
        verify(client, timeout(2000)).getMatchDetail(2);
        verify(client, never()).getMatchDetail(1);
    }

    @Test
    void doi_dau_ghep_them_tran_vua_xong_va_chi_lay_dung_hai_doi() {
        rows.put("teamHistory:1", new MatchesService.History(List.of(
                played(1, now.minus(Duration.ofDays(100)), 2, 1), played(2, now.minus(Duration.ofDays(50)), 1, 3),
                played(3, now.minus(Duration.ofDays(400)), 1, 2)), now.minus(Duration.ofHours(20))));
        when(fixtures.findFinishedBetween(1, 2)).thenReturn(List.of(fixture(7, now.minus(Duration.ofHours(3)), "FINISHED", 3, 0, now)));
        assertThat(details.headToHead(1, 2)).extracting(MatchDto::id).containsExactly(7L, 1L);
        verifyNoInteractions(client);
    }

    @Test
    void nhieu_nguoi_mo_cung_mot_trang_chi_mot_lan_goi() throws Exception {
        when(client.getTeamMatches(eq(1L), any(), any())).thenAnswer(i -> { Thread.sleep(150); return new MatchesApiResponse(List.of()); });
        when(client.getTeam(57)).thenAnswer(i -> { Thread.sleep(150); return team(57, 2); });
        try (var pool = Executors.newFixedThreadPool(20)) {
            var jobs = IntStream.range(0, 20).mapToObj(i -> pool.submit(() -> i % 2 == 0 ? teams.getTeam(57) : details.headToHead(i % 4 == 1 ? 1 : 2, i % 4 == 1 ? 2 : 1))).toList();
            for (var j : jobs) j.get();
        }
        verify(client, times(1)).getTeam(57);
        verify(client, times(1)).getTeamMatches(anyLong(), any(), any());
    }

    @Test
    void loi_nguon_la_503_khong_phai_500_va_khong_duoc_luu() throws Exception {
        for (RuntimeException failure : List.of(HttpClientErrorException.create(HttpStatus.TOO_MANY_REQUESTS, "x", null, null, null),
                HttpServerErrorException.create(HttpStatus.BAD_GATEWAY, "x", null, null, null), new ResourceAccessException("timeout"))) {
            clock.addAndGet(120_000);
            org.mockito.Mockito.doThrow(failure).when(client).getTeam(5);
            org.mockito.Mockito.doThrow(failure).when(client).getMatchDetail(5);
            org.mockito.Mockito.doThrow(failure).when(client).getTeamMatches(eq(5L), any(), any());
            for (String url : List.of("/api/teams/5", "/api/matches/5", "/api/matches/head-to-head?teamA=6&teamB=5")) {
                http.perform(get(url)).andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.message").isNotEmpty());
            }
        }
        verify(client, times(3)).getTeam(5);
        assertThat(rows).isEmpty();
    }

    @Test
    void json_cua_ba_trang_giu_nguyen_khong_lo_truong_moi() throws Exception {
        when(client.getTeam(57)).thenReturn(team(57, 1));
        when(client.getMatchDetail(9)).thenReturn(new MatchDetailApiResponse(9, now.toString(), "TIMED", 1, "S", "V", null,
                new StandingsApiResponse.Team(1, "A", "A", "A", null), new StandingsApiResponse.Team(2, "B", "B", "B", null), null, null));
        http.perform(get("/api/teams/57")).andExpect(status().isOk()).andExpect(jsonPath("$.coachName").value("HLV")).andExpect(jsonPath("$.fetchedAt").doesNotExist());
        http.perform(get("/api/matches/9")).andExpect(status().isOk()).andExpect(jsonPath("$.venue").value("V")).andExpect(jsonPath("$.fetchedAt").doesNotExist());
    }

    @Test
    void nap_san_moi_giai_mot_luot_cho_moi_doi_roi_doi_dau_cho_tran_gan_nhat_va_khong_lap_lai() throws Exception {
        for (String c : MatchSyncService.COMPETITIONS) when(client.getTeamsOf(c)).thenReturn(new TeamsApiResponse(List.of(team(1, 2), team(2, 2), team(3, 0))));
        when(client.getTeamMatches(eq(1L), any(), any())).thenReturn(new MatchesApiResponse(List.of()));
        when(fixtures.findByUtcDateBetweenOrderByUtcDateAsc(any(), any())).thenReturn(List.of(
                fixture(1, now.minus(Duration.ofDays(1)), "FINISHED", 1, 0, now), fixture(2, now.plus(Duration.ofDays(9)), "TIMED", null, null, now)));
        DetailFill fill = ctx.getBean(DetailFill.class);
        for (int i = 0; i < 12; i++) { fill.fillNext(); clock.addAndGet(61_000); }
        for (String c : MatchSyncService.COMPETITIONS) verify(client, times(1)).getTeamsOf(c);
        verify(client, times(1)).getTeamMatches(anyLong(), any(), any());
        assertThat(syncs).hasSize(6);
        assertThat(teams.getTeam(2).team().coachName()).isEqualTo("HLV");
        verify(client, never()).getTeam(anyLong());
        assertThat(details.headToHead(2, 1)).isEmpty();

        // luc dang ban thi khong lay luot cua nguoi dung
        syncs.clear();
        exhaust();
        ctx.getBean(DetailFill.class).fillNext();
        verify(client, times(1)).getTeamsOf("PL");
    }
}
