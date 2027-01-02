package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.PredictionRequest;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.entity.MiniLeague;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.FavoriteTeamRepository;
import com.hoangthong.footballtracker.repository.LeagueMemberRepository;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import com.hoangthong.footballtracker.repository.MiniLeagueRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.RoomMessageRepository;
import com.hoangthong.footballtracker.repository.UserBadgeRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.repository.WeeklyChampionRepository;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** ADMIN la tai khoan van hanh: may chu tu choi moi thao tac thi dau va khong tra so lieu thi dau, theo VAI TRO. */
class AdminNotCompetitorTest {

    private static final String ADMIN = "admin@example.com";
    private static final String PLAYER = "an@example.com";

    private final MatchFixtureRepository matches = mock(MatchFixtureRepository.class);
    private final PredictionRepository predictions = mock(PredictionRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final WeeklyChampionRepository champions = mock(WeeklyChampionRepository.class);
    private final UserBadgeRepository badges = mock(UserBadgeRepository.class);
    private final MiniLeagueRepository leagues = mock(MiniLeagueRepository.class);
    private final LeagueMemberRepository members = mock(LeagueMemberRepository.class);
    private final RoomMessageRepository messages = mock(RoomMessageRepository.class);

    private final PredictionService predictionService = new PredictionService(matches, predictions, users, champions);
    private final BadgeService badgeService = new BadgeService(predictions, badges, users, champions, mock(WebPushService.class));
    private final MiniLeagueService leagueService = new MiniLeagueService(leagues, members, users, predictions, messages,
            mock(MentionService.class));

    private final User admin = user(1L, ADMIN, Role.ADMIN);
    private final User player = user(2L, PLAYER, Role.USER);

    private static User user(long id, String email, Role role) {
        User u = new User(email, "hash");
        ReflectionTestUtils.setField(u, "id", id);
        u.setRole(role);
        u.setFeaturedBadge("PROPHET");
        return u;
    }

    @BeforeEach
    void setUp() {
        for (User u : List.of(admin, player)) {
            when(users.findByEmail(u.getEmail())).thenReturn(Optional.of(u));
            when(users.findById(u.getId())).thenReturn(Optional.of(u));
        }
    }

    private static void refused(ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
            assertThat(ex.getStatusCode().value()).isEqualTo(403);
            assertThat(ex.getReason()).isEqualTo("admin_cannot_compete");
        });
    }

    @Test
    void admin_khong_gui_sua_du_doan_va_khong_dat_x2_duoc() {
        refused(() -> predictionService.submitPrediction(ADMIN, new PredictionRequest(1, 2, 1)));
        refused(() -> predictionService.setDouble(ADMIN, 1, true));
        refused(() -> predictionService.setDouble(ADMIN, 1, false));
        verifyNoInteractions(predictions);
    }

    @Test
    void admin_khong_tao_va_khong_vao_phong_duoc() {
        refused(() -> leagueService.createLeague(ADMIN, "Phong"));
        refused(() -> leagueService.joinLeague(ADMIN, "ABC123"));
        verify(leagues, never()).save(any());
        verify(members, never()).save(any());
    }

    @Test
    void admin_trong_phong_cu_van_doc_va_nhan_tin_duoc() {
        MiniLeague room = new MiniLeague("Phong", "ABC123", player);
        when(leagues.findById(9L)).thenReturn(Optional.of(room));
        when(members.existsByLeagueAndUser(room, admin)).thenReturn(true);

        leagueService.postMessage(ADMIN, 9L, "xin chao", null);

        verify(messages).save(any());
    }

    @Test
    void admin_khong_duoc_trao_va_khong_ghim_huy_hieu() {
        badgeService.evaluateBadgesForUser(1L);
        assertThat(badgeService.getBadgesForUser(ADMIN)).isEmpty();
        assertThat(badgeService.getRecentBadges(ADMIN)).isEmpty();
        refused(() -> badgeService.setFeaturedBadge(ADMIN, "PROPHET"));
        verifyNoInteractions(badges, predictions);
        assertThat(admin.shownBadge()).isNull();
        assertThat(admin.getFeaturedBadge()).isEqualTo("PROPHET"); // du lieu cu khong bi xoa
    }

    @Test
    void admin_khong_thay_lich_su_danh_hieu_va_x2_cu() {
        assertThat(predictionService.getMyHistory(ADMIN)).isEmpty();
        assertThat(predictionService.myWeeklyChampions(ADMIN)).isEmpty();
        assertThat(predictionService.currentWeekDouble(ADMIN)).isNull();
        verifyNoInteractions(predictions, champions);
    }

    @Test
    void ho_so_admin_khong_co_so_lieu_thi_dau() {
        var friends = mock(FriendshipService.class);
        when(friends.relationWith(any(), anyLong())).thenReturn(FriendshipService.Relation.NONE);
        var dto = new PublicProfileService(users, predictions, badgeService, friends,
                mock(FavoriteTeamRepository.class), champions).get(1L, null);

        assertThat(dto.isAdmin()).isTrue();
        assertThat(dto.totalPoints() + dto.totalPredictions() + dto.exactScores() + dto.hitRate() + dto.weeklyWins()).isZero();
        assertThat(dto.pointsTimeline()).isEmpty();
        assertThat(dto.analytics()).isNull();
        assertThat(dto.badges()).isEmpty();
        assertThat(dto.weeklyTitles()).isEmpty();
        verifyNoInteractions(predictions, champions);
    }

    @Test
    void nguoi_choi_van_du_doan_va_vao_phong_nhu_cu() {
        MatchFixture match = new MatchFixture(1);
        match.setUtcDate(Instant.now().plusSeconds(3600));
        when(matches.findById(1L)).thenReturn(Optional.of(match));
        predictionService.submitPrediction(PLAYER, new PredictionRequest(1, 2, 1));
        verify(predictions).save(any());

        when(leagues.findByInviteCode("ABC123")).thenReturn(Optional.of(new MiniLeague("Phong", "ABC123", player)));
        leagueService.joinLeague(PLAYER, "abc123");
        verify(members).save(any());
        assertThat(badgeService.getBadgesForUser(PLAYER)).hasSize(8);
        assertThat(player.shownBadge()).isEqualTo("PROPHET");
    }
}
