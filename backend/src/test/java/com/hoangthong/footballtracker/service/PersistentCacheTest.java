package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.client.dto.ScorersApiResponse;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.FootballDataStore;
import com.hoangthong.footballtracker.config.PersistedResult;
import com.hoangthong.footballtracker.dto.MatchDto;
import com.hoangthong.footballtracker.dto.ScorerDto;
import com.hoangthong.footballtracker.dto.StandingRow;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.function.BooleanSupplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Package A: du lieu song qua lan khoi dong lai, khong bi du lieu hong ghi de, va khoi dong khong an het luot goi nguon. */
class PersistentCacheTest {

    private static final int YEAR = SeasonLabel.likelyCurrentSeasonStartYear(LocalDate.now());
    private static final ObjectMapper JSON = Jackson2ObjectMapperBuilder.json().build();

    /** "Database": luu JSON that de kiem ca viec doc / ghi lai. */
    private static final class MemoryStore implements FootballDataStore {
        final Map<String, String> rows = new ConcurrentHashMap<>();
        final Map<String, Instant> syncs = new ConcurrentHashMap<>();
        final JdbcFootballDataStore keys = new JdbcFootballDataStore(mock(JdbcTemplate.class), JSON, new FootballDataGuard());

        @Override public PersistedResult load(String cache, Object key) {
            var row = keys.rowOf(cache, key);
            try {
                return row == null || !rows.containsKey(row.dbKey()) ? null : JSON.readValue(rows.get(row.dbKey()), row.type());
            } catch (Exception e) { throw new AssertionError(e); }
        }
        @Override public void save(String cache, Object key, PersistedResult value) {
            var row = keys.rowOf(cache, key);
            try { if (row != null && value.storable()) rows.put(row.dbKey(), JSON.writeValueAsString(value)); }
            catch (Exception e) { throw new AssertionError(e); }
        }
        @Override public Map<String, Instant> lastSyncs() { return syncs; }
        @Override public void recordSync(String c, Instant at) { syncs.put(c, at); }
    }

    private final MemoryStore db = new MemoryStore();

    /** Mot lan chay backend: bo nho moi, database cu. */
    private final class Backend implements AutoCloseable {
        final FootballDataClient client = mock(FootballDataClient.class);
        final java.util.concurrent.atomic.AtomicLong clock = new java.util.concurrent.atomic.AtomicLong(10_000_000);
        final FootballDataGuard guard = new FootballDataGuard(clock::get, since -> null, UpstreamQuota.ALONE);
        final AnnotationConfigApplicationContext ctx = new AnnotationConfigApplicationContext();
        final StandingsService standings;
        final ScorersService scorers;
        final MatchesService matches;
        final CacheManager caches;

        Backend() {
            ctx.register(Caching.class);
            ctx.registerBean(FootballDataClient.class, () -> client);
            ctx.registerBean(FootballDataGuard.class, () -> guard);
            ctx.registerBean(CacheManager.class, () -> new CacheConfig(30, 200, 168).cacheManager(guard, db));
            ctx.register(StandingsService.class, ScorersService.class, MatchesService.class);
            ctx.refresh();
            standings = ctx.getBean(StandingsService.class);
            scorers = ctx.getBean(ScorersService.class);
            matches = ctx.getBean(MatchesService.class);
            caches = ctx.getBean(CacheManager.class);
        }
        void exhaustQuota() { for (int i = 0; i < 8; i++) guard.acquireCore(); }
        @Override public void close() { ctx.close(); }
    }

    @EnableCaching
    static class Caching { }

    private static void eventually(BooleanSupplier ok) throws InterruptedException {
        for (int i = 0; i < 200 && !ok.getAsBoolean(); i++) Thread.sleep(10);
        assertThat(ok.getAsBoolean()).isTrue();
    }

    private static StandingsApiResponse table(int startYear, int teams) {
        List<StandingsApiResponse.TableEntry> rows = java.util.stream.IntStream.rangeClosed(1, teams)
                .mapToObj(i -> new StandingsApiResponse.TableEntry(i, team(i), 3, 1, 1, 1, 4, 2, 2, 0, "W,D,L")).toList();
        return new StandingsApiResponse(null, List.of(new StandingsApiResponse.StandingBlock("LEAGUE", "TOTAL", rows)), season(startYear));
    }

    private static StandingsApiResponse.Season season(int y) { return new StandingsApiResponse.Season(y + "-08-15", (y + 1) + "-05-30", 3); }

    private static StandingsApiResponse.Team team(long id) { return new StandingsApiResponse.Team(id, "T" + id, "T" + id, "T", null); }

    private static StandingsService.Result savedTable(int teams, String label, Duration age) {
        return new StandingsService.Result(java.util.stream.IntStream.rangeClosed(1, teams)
                .mapToObj(i -> new StandingRow(i, i, "T" + i, null, 3, 1, 1, 1, 2, 2, 0, 4, null)).toList(), label, null, Instant.now().minus(age));
    }

    private static MatchDto dto(long id, Instant kickoff, String status) {
        return new MatchDto(id, kickoff.toString(), status, 1, "REGULAR_SEASON", 1, "A", null, 2, "B", null, null, null);
    }

    private static MatchesApiResponse.Match match(long id, LocalDate day, String status) {
        return new MatchesApiResponse.Match(id, day + "T12:00:00Z", status, 1, "REGULAR_SEASON", team(1), team(2), null);
    }

    private static final Duration DAYS_5 = Duration.ofDays(5);

    @Test
    void khoi_dong_lai_luc_het_luot_van_du_24_trang_khong_goi_nguon_va_dung_gio() throws Exception {
        Instant at = Instant.now().minus(DAYS_5);
        for (String c : FootballDataGuard.COMPETITIONS) {
            db.save(CacheConfig.STANDINGS_CACHE, c + ":null", savedTable(20, YEAR + "/x", DAYS_5));
            db.save(CacheConfig.SCORERS_CACHE, c + ":null", new ScorersService.Result(List.of(new ScorerDto(1, 1, "P", null, 1, "T", null, 3, 2, 0)), "x", at));
            db.save(CacheConfig.MATCHES_CACHE, "UPCOMING:" + c, new MatchesService.Result(List.of(dto(1, Instant.now().plusSeconds(9000), "TIMED")), at));
            db.save(CacheConfig.MATCHES_CACHE, "RESULTS:" + c, new MatchesService.Result(List.of(dto(2, at, "FINISHED")), at));
        }
        try (Backend b = new Backend()) {
            b.exhaustQuota();
            for (String c : FootballDataGuard.COMPETITIONS) {
                assertThat(b.standings.getStandings(c, null).rows()).hasSize(20);
                assertThat(b.scorers.getScorers(c, null).fetchedAt()).isEqualTo(at);
                assertThat(b.matches.getUpcoming(c).fetchedAt()).isEqualTo(at);
                assertThat(b.matches.getResults(c).matches()).hasSize(1);
            }
            verifyNoInteractions(b.client);
        }
    }

    @Test
    void qua_7_ngay_thi_khong_hien_nua() {
        db.save(CacheConfig.STANDINGS_CACHE, "PL:null", savedTable(20, "x", Duration.ofDays(7).plusHours(1)));
        try (Backend b = new Backend()) {
            b.exhaustQuota();
            assertThatThrownBy(() -> b.standings.getStandings("PL", null)).isInstanceOf(ResponseStatusException.class);
        }
    }

    @Test
    void lay_ve_thi_luu_va_lan_chay_sau_dung_lai() throws Exception {
        try (Backend b = new Backend()) {
            when(b.client.getStandings("PL", null)).thenReturn(table(YEAR, 20));
            b.standings.getStandings("PL", null);
            eventually(() -> db.rows.containsKey("STANDINGS:PL:current"));
        }
        try (Backend b = new Backend()) {
            assertThat(b.standings.getStandings("PL", null).rows()).hasSize(20);
            verifyNoInteractions(b.client);
        }
    }

    @Test
    void lam_moi_ra_bang_rong_thieu_doi_hoac_loi_thi_giu_ban_cu_ca_bo_nho_lan_database() throws Exception {
        String label = SeasonLabel.ofStartYear(YEAR);
        for (StandingsApiResponse bad : List.of(table(YEAR, 0), table(YEAR, 7), new StandingsApiResponse(null, null, null))) {
            db.save(CacheConfig.STANDINGS_CACHE, "PL:null", savedTable(20, label, Duration.ofHours(1)));
            String before = db.rows.get("STANDINGS:PL:current");
            try (Backend b = new Backend()) {
                CountDownLatch called = new CountDownLatch(1);
                when(b.client.getStandings("PL", null)).thenAnswer(i -> { called.countDown(); return bad; });
                b.standings.getStandings("PL", null);
                called.await();
                Thread.sleep(50);
                assertThat(b.standings.getStandings("PL", null).rows()).hasSize(20);
                assertThat(db.rows.get("STANDINGS:PL:current")).isEqualTo(before);
                verify(b.client, times(1)).getStandings("PL", null); // khong hoi lai lien tuc
            }
        }
    }

    @Test
    void sang_mua_moi_thi_bang_moi_duoc_thay_ban_cu() throws Exception {
        db.save(CacheConfig.STANDINGS_CACHE, "CL:null", savedTable(36, SeasonLabel.ofStartYear(YEAR - 1), Duration.ofHours(1)));
        try (Backend b = new Backend()) {
            when(b.client.getStandings("CL", null)).thenReturn(table(YEAR, 20));
            b.standings.getStandings("CL", null);
            eventually(() -> b.standings.getStandings("CL", null).rows().size() == 20);
        }
    }

    @Test
    void quy_tac_rong_cua_tran_dau_va_vua_pha_luoi() {
        Instant now = Instant.now();
        var empty = new MatchesService.Result(List.of(), now);
        assertThat(empty.rejectOver(new MatchesService.Result(List.of(dto(1, now.plusSeconds(3600), "TIMED")), now))).isNotNull();
        assertThat(empty.rejectOver(new MatchesService.Result(List.of(dto(1, now.minusSeconds(3600), "TIMED")), now))).isNull();   // da da het
        assertThat(empty.rejectOver(new MatchesService.Result(List.of(dto(1, now.minus(Duration.ofDays(3)), "FINISHED")), now))).isNotNull();
        assertThat(empty.rejectOver(new MatchesService.Result(List.of(dto(1, now.minus(Duration.ofDays(20)), "FINISHED")), now))).isNull();
        var scorer = new ScorersService.Result(List.of(new ScorerDto(1, 1, "P", null, 1, "T", null, 3, 2, 0)), "2026/27");
        assertThat(new ScorersService.Result(List.of(), null).rejectOver(scorer)).isNotNull();
        assertThat(new ScorersService.Result(List.of(), "2026/27").rejectOver(scorer)).isNotNull();
        assertThat(new ScorersService.Result(List.of(), "2027/28").rejectOver(scorer)).isNull();
        assertThat(new ScorersService.Result(List.of(), null).storable()).isFalse();
    }

    @Test
    void moi_mua_mot_ban_rieng_va_nguon_tra_sai_mua_thi_bao_loi() throws Exception {
        try (Backend b = new Backend()) {
            when(b.client.getStandings("PL", null)).thenReturn(table(YEAR, 20));
            when(b.client.getStandings("PL", YEAR - 1)).thenReturn(table(YEAR - 1, 18));
            when(b.client.getStandings("PL", YEAR - 2)).thenReturn(table(YEAR, 20));           // hoi mua cu, tra mua nay
            when(b.client.getScorers("PL", YEAR - 2)).thenReturn(new ScorersApiResponse(List.of(), season(YEAR)));
            assertThat(b.standings.getStandings("PL", null).rows()).hasSize(20);
            assertThat(b.standings.getStandings("PL", YEAR - 1).rows()).hasSize(18);
            assertThatThrownBy(() -> b.standings.getStandings("PL", YEAR - 2)).isInstanceOf(ResponseStatusException.class);
            assertThatThrownBy(() -> b.scorers.getScorers("PL", YEAR - 2)).isInstanceOf(ResponseStatusException.class);
            eventually(() -> db.rows.size() == 2);
            assertThat(db.rows).containsOnlyKeys("STANDINGS:PL:current", "STANDINGS:PL:" + (YEAR - 1));
        }
    }

    @Test
    void khong_luu_ma_giai_hoac_mua_tuy_y() {
        for (String k : List.of("XX:null", "PL:1900", "PL")) assertThat(db.keys.rowOf(CacheConfig.STANDINGS_CACHE, k)).isNull();
        for (String k : List.of("DETAIL:1", "H2H:1:2", "UPCOMING:XX")) assertThat(db.keys.rowOf(CacheConfig.MATCHES_CACHE, k)).isNull();
        assertThat(db.keys.rowOf(CacheConfig.TEAMS_CACHE, "57").dbKey()).isEqualTo("TEAM:57");
    }

    @Test
    void admin_xoa_cache_hoi_nguon_ngay_nhung_nguon_loi_thi_van_con_ban_cu() {
        try (Backend b = new Backend()) {
            when(b.client.getStandings("PL", null)).thenReturn(table(YEAR, 20)).thenReturn(table(YEAR, 21))
                    .thenThrow(new HttpClientErrorException(HttpStatus.TOO_MANY_REQUESTS));
            b.standings.getStandings("PL", null);
            b.caches.getCache(CacheConfig.STANDINGS_CACHE).clear();
            assertThat(b.standings.getStandings("PL", null).rows()).hasSize(21);
            b.caches.getCache(CacheConfig.STANDINGS_CACHE).clear();
            assertThat(b.standings.getStandings("PL", null).rows()).hasSize(21);
            assertThat(b.standings.getStandings("PL", null).rows()).hasSize(21);
            verify(b.client, times(3)).getStandings("PL", null);
        }
    }

    @Test
    void nhieu_nguoi_cung_xem_muc_chua_co_chi_goi_nguon_mot_lan() throws Exception {
        try (Backend b = new Backend(); var pool = Executors.newFixedThreadPool(50)) {
            when(b.client.getStandings("PL", null)).thenAnswer(i -> { Thread.sleep(200); return table(YEAR, 20); });
            var all = java.util.stream.IntStream.range(0, 50).mapToObj(i -> pool.submit(() -> b.standings.getStandings("PL", null).rows().size())).toList();
            for (var f : all) assertThat(f.get()).isEqualTo(20);
            verify(b.client, times(1)).getStandings("PL", null);
        }
    }

    @Test
    void lich_cu_khong_hien_tran_da_qua_gio() {
        Instant now = Instant.now();
        var old = new MatchesService.Result(List.of(dto(1, now.minusSeconds(60), "TIMED"), dto(2, now.plusSeconds(60), "TIMED")), now.minus(DAYS_5));
        assertThat(old.withoutStarted(now).matches()).extracting(MatchDto::id).containsExactly(2L);
        assertThat(old.withoutStarted(now).fetchedAt()).isEqualTo(old.fetchedAt());
    }

    // ---------- Dong bo lich ----------

    private final MatchFixtureRepository fixtures = mock(MatchFixtureRepository.class);

    private MatchSyncService sync(Backend b) {
        return new MatchSyncService(b.client, fixtures, mock(PredictionScoringService.class), b.guard, b.matches, db, JobLease.ALWAYS);
    }

    @Test
    void khoi_dong_con_han_thi_khong_dong_bo_nhung_van_chay_ti_so_truc_tiep() {
        for (String c : FootballDataGuard.COMPETITIONS) db.syncs.put(c, Instant.now().minus(Duration.ofMinutes(20)));
        MatchFixture live = new MatchFixture(7);
        live.setUtcDate(Instant.now().minusSeconds(1800));
        live.setCompetition("SA");
        when(fixtures.findByUtcDateBetweenOrderByUtcDateAsc(any(), any())).thenReturn(List.of(live));
        when(fixtures.findByStatusInAndUtcDateBetween(any(), any(), any())).thenReturn(List.of(live));
        try (Backend b = new Backend()) {
            MatchSyncService s = sync(b);
            s.syncDue();
            verifyNoInteractions(b.client);
            s.syncLiveCompetitions();
            verify(b.client, times(1)).getMatchesOf(any(), any(), any());
        }
    }

    @Test
    void khoi_dong_khong_co_tran_thi_job_truc_tiep_khong_goi_gi() {
        for (String c : FootballDataGuard.COMPETITIONS) db.syncs.put(c, Instant.now());
        try (Backend b = new Backend()) {
            MatchSyncService s = sync(b);
            s.syncDue();
            s.syncLiveCompetitions();
            verifyNoInteractions(b.client);
        }
    }

    @Test
    void khoi_dong_lanh_moi_nhip_chi_2_giai_va_du_6_giai_sau_3_nhip() {
        try (Backend b = new Backend()) {
            when(b.client.getMatches(anyString(), any(), any())).thenReturn(new MatchesApiResponse(List.of()));
            MatchSyncService s = sync(b);
            for (int tick = 1; tick <= 5; tick++) {
                s.syncDue();
                b.clock.addAndGet(31_000); // muc nen: toi da 6 luot moi phut
                verify(b.client, times(Math.min(6, tick * 2))).getMatches(anyString(), any(), any());
            }
            assertThat(db.syncs).hasSize(6);
        }
    }

    @Test
    void giai_loi_khong_duoc_ghi_la_da_dong_bo_va_khong_bi_goi_lai_moi_nhip() {
        try (Backend b = new Backend()) {
            when(b.client.getMatches(anyString(), any(), any())).thenThrow(new HttpClientErrorException(HttpStatus.TOO_MANY_REQUESTS));
            MatchSyncService s = sync(b);
            for (int i = 0; i < 6; i++) { s.syncDue(); b.clock.addAndGet(61_000); }
            verify(b.client, times(6)).getMatches(anyString(), any(), any());
            assertThat(db.syncs).isEmpty();
        }
    }

    @Test
    void mot_lan_goi_nuoi_ca_lich_ket_qua_va_match_fixture_giu_cua_so_cu() {
        LocalDate today = LocalDate.now();
        when(fixtures.findById(any())).thenReturn(java.util.Optional.empty());
        try (Backend b = new Backend()) {
            when(b.client.getMatches(eq("PL"), any(), any())).thenReturn(new MatchesApiResponse(List.of(
                    match(1, today.minusDays(14), "FINISHED"), match(2, today.minusDays(2), "FINISHED"),
                    match(3, today.plusDays(1), "TIMED"), match(4, today.plusDays(14), "TIMED"), match(5, today.plusDays(15), "TIMED"))));
            sync(b).syncAll();
            assertThat(b.matches.getResults("PL").matches()).extracting(MatchDto::id).containsExactly(2L, 1L);
            assertThat(b.matches.getUpcoming("PL").matches()).extracting(MatchDto::id).containsExactly(3L, 4L);
            verify(b.client, times(1)).getMatches("PL", today.minusDays(14), today.plusDays(15));
            ArgumentCaptor<MatchFixture> saved = ArgumentCaptor.forClass(MatchFixture.class);
            verify(fixtures, times(3)).save(saved.capture());
            assertThat(saved.getAllValues()).extracting(MatchFixture::getId).containsExactly(2L, 3L, 4L);
        }
    }

    @Test
    void nap_sau_khoi_dong_moi_nhip_mot_muc_va_nhuong_nguoi_dung() {
        try (Backend b = new Backend()) {
            when(b.client.getStandings(anyString(), any())).thenReturn(table(YEAR, 20));
            StartupFill fill = new StartupFill(b.standings, b.scorers, b.guard, mock(DetailFill.class));
            fill.fillNext();
            verify(b.client, times(1)).getStandings(anyString(), any());
            for (int i = 0; i < 5; i++) b.guard.acquireCore();
            fill.fillNext();                                     // da dung 6 luot -> dung lai
            verify(b.client, times(1)).getStandings(anyString(), any());
            verify(b.client, never()).getScorers(anyString(), any());
        }
    }
}
