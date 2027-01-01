package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse.Team;
import com.hoangthong.footballtracker.config.FootballDataStore;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Ti so truc tiep: 6 giai deu duoc cap nhat, khong mat tran, khong chay trung giua hai ban backend, het luot thi thu lai. */
class MatchSyncLiveTest {

    private static final List<String> ALL = List.of("PL", "PD", "BL1", "SA", "FL1", "CL");

    private final FootballDataClient client = mock(FootballDataClient.class);
    private final MatchFixtureRepository repository = mock(MatchFixtureRepository.class);
    private final PredictionScoringService scoring = mock(PredictionScoringService.class);
    private final Map<String, Instant> syncs = new HashMap<>();
    private final FootballDataStore store = new FootballDataStore() {
        @Override public com.hoangthong.footballtracker.config.PersistedResult load(String c, Object k) { return null; }
        @Override public void save(String c, Object k, com.hoangthong.footballtracker.config.PersistedResult v) { }
        @Override public Map<String, Instant> lastSyncs() { return syncs; }
        @Override public void recordSync(String code, Instant at) { syncs.put(code, at); }
    };
    private FootballDataGuard guard;
    private MatchSyncService service;

    @BeforeEach
    void setUp() {
        ALL.forEach(c -> syncs.put(c, Instant.now()));
        syncs.put("REPAIR", Instant.now());
        when(repository.findById(anyLong())).thenReturn(Optional.empty());
        guard = new FootballDataGuard();
        service = backend(JobLease.ALWAYS);
    }

    private MatchSyncService backend(JobLease lease) {
        return new MatchSyncService(client, repository, scoring, guard, mock(MatchesService.class), store, lease);
    }

    private static MatchFixture fixture(long id, String code) {
        MatchFixture f = new MatchFixture(id);
        f.setCompetition(code);
        f.setUtcDate(Instant.now().minusSeconds(1800));
        return f;
    }

    /** Moi giai mot tran dang da: id = thu tu trong ALL. */
    private void playing(String... codes) {
        List<MatchFixture> live = Arrays.stream(codes).map(c -> fixture(ALL.indexOf(c), c)).toList();
        when(repository.findByStatusInAndUtcDateBetween(anyList(), any(), any())).thenReturn(live);
        when(repository.findByUtcDateBetweenOrderByUtcDateAsc(any(), any())).thenReturn(live);
    }

    private static MatchesApiResponse.Match match(long id, String code, LocalDate day) {
        Team t = new Team(1, "A", "A", "A", null);
        return new MatchesApiResponse.Match(id, day + "T12:00:00Z", "IN_PLAY", 1, "R", t, t, null, new MatchesApiResponse.Competition(code));
    }

    private static MatchesApiResponse combined(String... codes) {
        return new MatchesApiResponse(Arrays.stream(codes).map(c -> match(ALL.indexOf(c), c, LocalDate.now())).toList());
    }

    @Test
    void khong_co_tran_nao_thi_khong_goi_nguon_khong_xin_quyen_khong_hoi_tran() {
        JobLease lease = mock(JobLease.class);
        backend(lease).syncLiveCompetitions();
        verifyNoInteractions(client, lease);
        verify(repository, never()).findByStatusInAndUtcDateBetween(anyList(), any(), any());
    }

    @Test
    void sau_giai_cung_da_chi_mot_lan_goi_va_ca_sau_deu_duoc_ghi_roi_cham_diem() {
        playing(ALL.toArray(String[]::new));
        when(client.getMatchesOf(any(), any(), any())).thenReturn(combined(ALL.toArray(String[]::new)));
        service.syncLiveCompetitions();
        LocalDate today = LocalDate.now();
        verify(client).getMatchesOf(ALL, today.minusDays(1), today.plusDays(2));   // nguon khong tinh ngay cuoi
        verify(client, never()).getMatches(anyString(), any(), any());
        ArgumentCaptor<MatchFixture> saved = ArgumentCaptor.forClass(MatchFixture.class);
        verify(repository, times(6)).save(saved.capture());
        assertThat(saved.getAllValues()).extracting(MatchFixture::getCompetition).containsExactlyElementsOf(ALL);
        verify(scoring).scoreFinishedMatches();

        service.syncLiveCompetitions();                                            // chua toi 10 phut
        verify(client, times(1)).getMatchesOf(any(), any(), any());
    }

    @Test
    void lan_goi_gop_thieu_tran_thi_goi_rieng_dung_giai_do() {
        playing("PL", "SA");
        when(client.getMatchesOf(any(), any(), any())).thenReturn(combined("PL"));
        when(client.getMatches(eq("SA"), any(), any())).thenReturn(new MatchesApiResponse(List.of()));
        service.syncLiveCompetitions();
        verify(client, times(1)).getMatches(eq("SA"), any(), any());
        verify(client, never()).getMatches(eq("PL"), any(), any());
    }

    @Test
    void lan_goi_gop_hong_thi_sau_giai_deu_duoc_cap_nhat_trong_hai_nhip() {
        playing(ALL.toArray(String[]::new));
        when(client.getMatchesOf(any(), any(), any())).thenThrow(new HttpClientErrorException(HttpStatus.BAD_REQUEST));
        when(client.getMatches(anyString(), any(), any())).thenReturn(new MatchesApiResponse(List.of()));
        when(client.getMatches(eq("PL"), any(), any())).thenThrow(new RuntimeException("hong"));
        service.syncLiveCompetitions();
        verify(client, times(3)).getMatches(anyString(), any(), any());
        service.syncLiveCompetitions();
        for (String c : ALL) verify(client, times(1)).getMatches(eq(c), any(), any());
        service.syncLiveCompetitions();
        verify(client, times(1)).getMatchesOf(any(), any(), any());
    }

    @Test
    void het_luot_hoac_429_thi_khong_goi_va_nhip_sau_lam_lai() {
        playing("PL");
        for (int i = 0; i < 8; i++) guard.acquireCore();
        guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
        guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
        service.syncLiveCompetitions();
        verifyNoInteractions(client);
        assertThat(syncs).doesNotContainKey("LIVE");

        guard = new FootballDataGuard();
        service = backend(JobLease.ALWAYS);
        when(client.getMatchesOf(any(), any(), any())).thenThrow(HttpClientErrorException.create(HttpStatus.TOO_MANY_REQUESTS, "", null, null, null)).thenReturn(combined("PL"));
        service.syncLiveCompetitions();
        verify(client, never()).getMatches(anyString(), any(), any());
        service.syncLiveCompetitions();
        assertThat(syncs).containsKey("LIVE");
    }

    @Test
    void hai_ban_backend_chi_mot_ban_lay_ti_so() {
        playing("PL");
        when(client.getMatchesOf(any(), any(), any())).thenReturn(combined("PL"));
        MatchSyncService other = backend(JobLease.ALWAYS);
        other.syncDue();                                    // ca hai deu da khoi dong, chua ai lay ti so
        service.syncDue();
        service.syncLiveCompetitions();
        other.syncLiveCompetitions();                       // cam quyen sau: doc lai thay ban kia vua lam
        verify(client, times(1)).getMatchesOf(any(), any(), any());

        syncs.remove("LIVE");
        JobLease taken = mock(JobLease.class);
        backend(taken).syncLiveCompetitions();
        verify(client, times(1)).getMatchesOf(any(), any(), any());
        verify(taken, never()).release(anyString());
    }

    @Test
    void dong_bo_lich_nhuong_nguoi_dung_va_khong_dong_bo_lai_viec_ban_kia_da_lam() {
        ALL.forEach(c -> syncs.put(c, Instant.now().minus(Duration.ofMinutes(61))));   // vua den han
        when(client.getMatches(anyString(), any(), any())).thenReturn(new MatchesApiResponse(List.of()));
        for (int i = 0; i < 6; i++) guard.acquireCore();
        service.syncDue();
        verifyNoInteractions(client);                       // nguoi dung da dung 6 luot -> lich doi

        // Nguoi dung chiem het phan cua ho lien tuc: giai tre qua 10 phut van duoc dong bo, moi nhip 1, chua 1 luot cho ti so
        for (int i = 0; i < 2; i++) guard.acquireCore();
        ALL.forEach(c -> syncs.put(c, Instant.now().minus(Duration.ofMinutes(71))));
        backend(JobLease.ALWAYS).syncDue();
        verify(client, times(1)).getMatches(anyString(), any(), any());
        guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
        org.mockito.Mockito.clearInvocations(client);

        guard = new FootballDataGuard();
        MatchSyncService a = backend(JobLease.ALWAYS), b = backend(JobLease.ALWAYS);
        for (int i = 0; i < 4; i++) { a.syncDue(); b.syncDue(); }
        for (String c : ALL) verify(client, org.mockito.Mockito.atMost(1)).getMatches(eq(c), any(), any());
    }

    @Test
    void sua_tran_ket_moi_nhip_hai_giai_roi_cham_diem_va_khong_lap_lai() {
        syncs.remove("REPAIR");
        when(repository.findCompetitionsWithMatchesAround(anyList(), any(), any())).thenReturn(List.of("PL", "PD", "SA"));
        when(client.getMatches(anyString(), any(), any())).thenReturn(new MatchesApiResponse(List.of(match(9, "PL", LocalDate.now().minusDays(5)))));
        for (int i = 0; i < 4; i++) service.repairUnfinishedPastMatches();
        verify(client, times(3)).getMatches(anyString(), eq(LocalDate.now().minusDays(30)), any());
        verify(scoring, times(2)).scoreFinishedMatches();
        ArgumentCaptor<Instant> to = ArgumentCaptor.forClass(Instant.class);
        verify(repository, times(1)).findCompetitionsWithMatchesAround(anyList(), any(), to.capture());
        assertThat(to.getValue()).isBefore(Instant.now().minus(Duration.ofMinutes(179)));   // tran dang da khong phai tran ket
    }

    @Test
    void cua_so_tim_tran_lui_ve_qua_khu_de_bat_tran_dang_da_do() {
        playing("PL");
        when(client.getMatchesOf(any(), any(), any())).thenReturn(combined("PL"));
        ArgumentCaptor<Instant> from = ArgumentCaptor.forClass(Instant.class);
        service.syncLiveCompetitions();
        verify(repository).findByStatusInAndUtcDateBetween(anyList(), from.capture(), any());
        assertThat(from.getValue()).isBefore(Instant.now().minus(Duration.ofHours(2)));
    }

    @Test
    void doc_duoc_ma_giai_tu_json_that_cua_nguon() throws Exception {
        String json = """
                {"matches":[{"area":{"id":2072},"competition":{"id":2021,"name":"Premier League","code":"PL"},"season":{"id":2502},
                "id":560716,"utcDate":"2026-12-29T19:30:00Z","status":"FINISHED","matchday":18,"stage":"REGULAR_SEASON",
                "homeTeam":{"id":322,"name":"Hull City AFC"},"awayTeam":{"id":341,"name":"Leeds United FC"},
                "score":{"winner":"AWAY_TEAM","fullTime":{"home":0,"away":5},"halfTime":{"home":0,"away":3}}}]}""";
        MatchesApiResponse.Match m = new ObjectMapper().readValue(json, MatchesApiResponse.class).matches().get(0);
        assertThat(m.competition().code()).isEqualTo("PL");
        assertThat(m.score().fullTime().away()).isEqualTo(5);
    }
}
