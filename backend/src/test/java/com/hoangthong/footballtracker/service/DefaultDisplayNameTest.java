package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.dto.MiniLeagueDto;
import com.hoangthong.footballtracker.entity.MiniLeague;
import com.hoangthong.footballtracker.repository.LeagueMemberRepository;
import com.hoangthong.footballtracker.repository.MiniLeagueRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.RoomMessageRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Ten mac dinh khong bao gio lay tu email; ten nguoi dung tu dat luon duoc giu. */
class DefaultDisplayNameTest {

    private static User withId(User user, long id) {
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    @Test
    void dang_ky_bang_email_nhan_ten_trung_tinh() {
        User user = withId(User.fromVerifiedRegistration("nguyen.van.a@example.com", "x", Instant.now()), 1841);
        assertThat(user.displayNameOrFallback()).isEqualTo("Fan2841");
        assertThat(user.getDisplayName()).isNull();
    }

    @Test
    void tai_khoan_google_moi_nhan_ten_trung_tinh() {
        User user = withId(User.fromGoogle("nguyen.van.a@example.com", "x", "sub-1"), 1842);
        assertThat(user.displayNameOrFallback()).isEqualTo("Fan2842");
    }

    @Test
    void tai_khoan_cu_ten_rong_cung_khong_lo_email() {
        User user = withId(new User("nguyen.van.a@example.com", "x"), 5);
        user.setDisplayName("  ");
        assertThat(user.displayNameOrFallback()).isEqualTo("Fan1005");
    }

    @Test
    void ten_tu_dat_duoc_giu_nguyen() {
        User user = withId(new User("nguyen.van.a@example.com", "x"), 5);
        user.setDisplayName("Thủ Môn 99");
        assertThat(user.displayNameOrFallback()).isEqualTo("Thủ Môn 99");
    }

    @Test
    void chua_co_ma_tai_khoan_van_khong_lay_email() {
        assertThat(new User("nguyen.van.a@example.com", "x").displayNameOrFallback()).isEqualTo("Fan");
    }

    @Test
    void bang_xep_hang_phong_khong_lo_email() {
        MiniLeagueRepository leagues = mock(MiniLeagueRepository.class);
        LeagueMemberRepository members = mock(LeagueMemberRepository.class);
        UserRepository users = mock(UserRepository.class);
        User me = withId(new User("me@example.com", "x"), 1);
        MiniLeague league = mock(MiniLeague.class);
        when(league.getId()).thenReturn(9L);
        when(users.findByEmail("me@example.com")).thenReturn(Optional.of(me));
        when(leagues.findById(9L)).thenReturn(Optional.of(league));
        when(members.existsByLeagueAndUser(league, me)).thenReturn(true);
        when(members.findLeaderboard(9L)).thenReturn(List.of(
                new Object[]{1841L, "nguyen.van.a@example.com", null, 6L, 2L, 1L, null},
                new Object[]{5L, "tran.b@example.com", "Thủ Môn 99", 3L, 1L, 1L, null}));
        MiniLeagueService service = new MiniLeagueService(leagues, members, users, mock(PredictionRepository.class),
                mock(RoomMessageRepository.class), mock(MentionService.class));

        assertThat(service.leaderboard("me@example.com", 9L).entries())
                .extracting(MiniLeagueDto.LeagueLeaderboardEntry::name)
                .containsExactly("Fan2841", "Thủ Môn 99");
    }
}
