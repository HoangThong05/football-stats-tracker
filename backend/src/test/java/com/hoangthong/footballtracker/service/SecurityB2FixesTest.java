package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.FootballDataClient;
import com.hoangthong.footballtracker.controller.UserController;
import com.hoangthong.footballtracker.dto.MiniLeagueDto;
import com.hoangthong.footballtracker.entity.MiniLeague;
import com.hoangthong.footballtracker.entity.PushSubscription;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.LeagueMemberRepository;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import com.hoangthong.footballtracker.repository.MiniLeagueRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.PushSubscriptionRepository;
import com.hoangthong.footballtracker.repository.RoomMessageRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.repository.WeeklyChampionRepository;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Security Review B2 (rut gon): SR-03, SR-04, SR-05, SR-06, SR-08, SR-09. Dong thoi / giao dich that: kiem tren PostgreSQL rieng. */
class SecurityB2FixesTest {

    private static User user(long id, String email) {
        User u = new User(email, "hash");
        ReflectionTestUtils.setField(u, "id", id);
        return u;
    }

    // ===== SR-03 =====

    @Test
    void sr03_dat_x2_khoa_dong_tai_khoan_truoc_khi_doc_x2_cua_tuan() {
        UserRepository users = mock(UserRepository.class);
        PredictionRepository preds = mock(PredictionRepository.class);
        User u = user(7, "a@x.co");
        when(users.findByEmail("a@x.co")).thenReturn(Optional.of(u));
        when(preds.findByUserIdAndMatchId(7L, 99L)).thenReturn(Optional.empty());
        PredictionService service = new PredictionService(mock(MatchFixtureRepository.class), preds, users,
                mock(WeeklyChampionRepository.class));

        assertThatThrownBy(() -> service.setDouble("a@x.co", 99L, true)).hasMessageContaining("must_predict_first");
        InOrder order = inOrder(users, preds);
        order.verify(users).lockById(7L);
        order.verify(preds).findByUserIdAndMatchId(7L, 99L);
    }

    // ===== SR-08 =====

    @Test
    void sr08_xoa_phong_xoa_tin_nhan_truoc_roi_moi_xoa_phong_chi_chu_phong() {
        MiniLeagueRepository leagues = mock(MiniLeagueRepository.class);
        LeagueMemberRepository members = mock(LeagueMemberRepository.class);
        UserRepository users = mock(UserRepository.class);
        RoomMessageRepository messages = mock(RoomMessageRepository.class);
        User owner = user(1, "chu@x.co"), other = user(2, "khac@x.co");
        MiniLeague room = new MiniLeague("Phong", "ABC123", owner);
        ReflectionTestUtils.setField(room, "id", 5L);
        when(leagues.findById(5L)).thenReturn(Optional.of(room));
        when(users.findByEmail("chu@x.co")).thenReturn(Optional.of(owner));
        when(users.findByEmail("khac@x.co")).thenReturn(Optional.of(other));
        MiniLeagueService service = new MiniLeagueService(leagues, members, users, mock(PredictionRepository.class),
                messages, mock(MentionService.class));

        assertThatThrownBy(() -> service.deleteLeague("khac@x.co", 5L)).hasMessageContaining("not_owner");
        verify(messages, never()).deleteByLeagueId(anyLong());

        service.deleteLeague("chu@x.co", 5L);
        InOrder order = inOrder(messages, leagues);
        order.verify(messages).deleteByLeagueId(5L);
        order.verify(leagues).delete(room);
    }

    // ===== SR-05 =====

    @Test
    void sr05_thong_tin_phong_khong_con_email_chu_phong() {
        assertThat(Arrays.stream(MiniLeagueDto.LeagueResponse.class.getRecordComponents()).map(c -> c.getName()))
                .noneMatch(n -> n.toLowerCase().contains("email"));
    }

    // ===== SR-09 =====

    @Test
    void sr09_khach_an_danh_xem_ho_so_nhu_khong_co_nguoi_xem() {
        PublicProfileService profiles = mock(PublicProfileService.class);
        UserController controller = new UserController(profiles);
        controller.profile(3L, "anonymousUser");
        controller.profile(3L, null);
        controller.profile(3L, "ban@x.co");
        verify(profiles, times(2)).get(3L, null);
        verify(profiles).get(3L, "ban@x.co");
    }

    // ===== SR-04 =====

    @Test
    void sr04_chi_cho_phep_endpoint_cua_dich_vu_day_that() {
        for (String ok : List.of(
                "https://fcm.googleapis.com/fcm/send/abc:def",
                "https://FCM.GoogleAPIs.com/fcm/send/x",
                "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
                "https://web.push.apple.com/QK5abc",
                "https://wns2-by3p.notify.windows.com/w/?token=AwYAAAB",
                "https://fcm.googleapis.com:443/fcm/send/x")) {
            assertThat(PushEndpoints.isAllowed(ok)).as(ok).isTrue();
        }
        for (String bad : Arrays.asList(
                "http://fcm.googleapis.com/fcm/send/x",
                "https://127.0.0.1/x", "https://localhost/x", "https://[::1]/x", "https://169.254.169.254/latest/meta-data",
                "https://fcm.googleapis.com.evil.com/x", "https://evil.com/fcm.googleapis.com",
                "https://fcm.googleapis.com@127.0.0.1/x", "https://user:pw@fcm.googleapis.com/x",
                "https://fcm.googleapis.com:8443/x", "https://notify.windows.com/x", "https://evilnotify.windows.com/x",
                "https://push.apple.com.attacker.net/x", "https://fcm.googleapis.com./x", "https://xn--fcm-googleapis.com/x",
                "https://fcm.googleapis.com\\@evil.com/x", "https://exa mple.com/", "javascript:alert(1)", "", " ", null,
                "https://fcm.googleapis.com/" + "a".repeat(1000))) {
            assertThat(PushEndpoints.isAllowed(bad)).as(String.valueOf(bad)).isFalse();
        }
    }

    @Test
    void sr04_dang_ky_dia_chi_la_bi_tu_choi_va_dang_ky_cu_xau_bi_xoa_khong_bao_gio_goi() throws Exception {
        if (java.security.Security.getProvider("BC") == null) {
            java.security.Security.addProvider(new org.bouncycastle.jce.provider.BouncyCastleProvider());
        }
        PushSubscriptionRepository repo = mock(PushSubscriptionRepository.class);
        WebPushService push = new WebPushService(repo, "", "", "mailto:x@y.z", 86_400_000L); // tat, roi bat bang tay voi kenh gui gia
        ReflectionTestUtils.setField(push, "enabled", true);
        List<String> sent = new ArrayList<>();
        ReflectionTestUtils.setField(push, "pushService",
                (WebPushService.PushTransport) n -> { sent.add(n.getEndpoint()); return 201; });
        User u = user(9, "u@x.co");

        assertThatThrownBy(() -> push.subscribe(u, "https://127.0.0.1:8080/hook", "p", "a", java.time.Instant.now()))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("invalid_subscription");
        verify(repo, never()).save(any());

        String bad = "https://internal.example/admin", good = "https://fcm.googleapis.com/fcm/send/abc";
        when(repo.findByUserId(9L)).thenReturn(List.of(
                new PushSubscription(u, bad, "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", "tBHItJI5svbpez7KI4CCXg", java.time.Instant.now()),
                new PushSubscription(u, good, "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", "tBHItJI5svbpez7KI4CCXg", java.time.Instant.now())));
        push.sendToUser(u, "T", "B", "/");
        assertThat(sent).containsExactly(good);
        verify(repo).deleteByEndpoint(bad);
    }

    // ===== SR-06 =====

    @Test
    void sr06_chi_6_giai_va_mua_trong_pham_vi() {
        FootballDataGuard g = new FootballDataGuard();
        assertThat(FootballDataGuard.COMPETITIONS).containsExactlyInAnyOrder("PL", "PD", "BL1", "SA", "FL1", "CL");
        assertThat(g.allowsCompetition("XX")).isFalse();
        assertThat(g.allowsCompetition("pl")).isFalse(); // controller da viet hoa
        int y = Year.now(ZoneOffset.UTC).getValue();
        assertThat(g.allowsSeason(null)).isTrue();
        assertThat(g.allowsSeason(y - 3)).isTrue();
        assertThat(g.allowsSeason(y + 1)).isTrue();
        assertThat(g.allowsSeason(y - 4)).isFalse();
        assertThat(g.allowsSeason(y + 2)).isFalse();
        assertThat(g.allowsSeason(1990)).isFalse();
    }

    @Test
    void sr06_ma_doi_khong_ton_tai_duoc_nho_va_nhieu_ma_khac_nhau_bi_chan_boi_ngan_sach() {
        FootballDataClient client = mock(FootballDataClient.class);
        when(client.getTeam(anyLong())).thenThrow(HttpClientErrorException.create(HttpStatus.NOT_FOUND, "nf", null, null, null));
        TeamService teams = new TeamService(client, mock(TeamSquadService.class), new FootballDataGuard());

        assertThatThrownBy(() -> teams.getTeam(424242)).isInstanceOf(HttpClientErrorException.NotFound.class);
        assertThatThrownBy(() -> teams.getTeam(424242)).hasMessageContaining("not_found"); // tu bo nho, khong goi lai
        verify(client, times(1)).getTeam(424242);

        int busy = 0;
        for (long id = 1; id <= 50; id++) {
            try {
                teams.getTeam(900_000 + id);
            } catch (ResponseStatusException e) {
                if (e.getStatusCode() == HttpStatus.SERVICE_UNAVAILABLE) busy++;
            } catch (HttpClientErrorException ignored) {
                // lan goi duoc phep (ma la)
            }
        }
        // ngan sach DETAIL dot 3 (1 luot da dung o tren): 2 ma la duoc goi, 48 bi chan - khong goi ra ngoai
        verify(client, times(1 + 2)).getTeam(anyLong());
        assertThat(busy).isEqualTo(48);
    }

    @Test
    void sr06_giai_hoac_mua_ngoai_pham_vi_khong_goi_ra_ngoai_ket_qua_rong_nhu_cu() {
        FootballDataClient client = mock(FootballDataClient.class);
        FootballDataGuard g = new FootballDataGuard();
        StandingsService standings = new StandingsService(client, g);
        ScorersService scorers = new ScorersService(client, g);
        MatchesService matches = new MatchesService(client, g);

        assertThat(standings.getStandings("XX", null).rows()).isEmpty();
        assertThat(standings.getStandings("PL", 1990).seasonLabel()).isEqualTo("1990/91");
        assertThat(scorers.getScorers("ZZ", null).scorers()).isEmpty();
        assertThatThrownBy(() -> matches.getUpcoming("XX")).isInstanceOf(ResponseStatusException.class);
        verify(client, never()).getStandings(anyString(), any());
        verify(client, never()).getScorers(anyString(), any());
        verify(client, never()).getMatches(anyString(), any(), any());
    }
}
