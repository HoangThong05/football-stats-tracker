package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.entity.UserBadge;
import com.hoangthong.footballtracker.entity.WeeklyChampion;
import com.hoangthong.footballtracker.repository.FavoriteTeamRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.UserBadgeRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.repository.WeeklyChampionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Ho so cong khai (P3.1): ngay dat huy hieu, lich su Nhat tuan, va KHONG lo gi rieng tu. */
class PublicProfileActivityTest {

    private static final Instant EARNED = Instant.parse("2026-11-02T10:00:00Z");
    private static final Instant WEEK = Instant.parse("2026-11-29T17:00:00Z");

    private final UserRepository users = mock(UserRepository.class);
    private final PredictionRepository predictions = mock(PredictionRepository.class);
    private final UserBadgeRepository badges = mock(UserBadgeRepository.class);
    private final WeeklyChampionRepository champions = mock(WeeklyChampionRepository.class);
    private final FriendshipService friends = mock(FriendshipService.class);
    private final ObjectMapper json = new ObjectMapper().registerModule(new JavaTimeModule());
    private PublicProfileService service;

    @BeforeEach
    void setUp() {
        User an = new User("an.that@example.com", "hash");
        ReflectionTestUtils.setField(an, "id", 2L);
        an.setRole(Role.USER);
        when(users.findById(2L)).thenReturn(Optional.of(an));
        when(friends.relationWith(any(), anyLong())).thenReturn(FriendshipService.Relation.NONE);
        UserBadge rookie = new UserBadge(an, "ROOKIE");
        ReflectionTestUtils.setField(rookie, "earnedAt", EARNED);
        when(badges.findByUserId(2L)).thenReturn(List.of(rookie));
        when(champions.countByUserId(2L)).thenReturn(1L);
        when(champions.findByUserIdOrderByWeekStartDesc(2L, WeeklyChampionRepository.LATEST))
                .thenReturn(List.of(new WeeklyChampion(2L, WEEK, 14)));
        service = new PublicProfileService(users, predictions,
                new BadgeService(predictions, badges, users, champions, mock(WebPushService.class)), friends,
                mock(FavoriteTeamRepository.class), champions);
    }

    @Test
    void huy_hieu_da_dat_co_ngay_that_chua_dat_thi_null() {
        assertThat(service.get(2L, null).badges()).hasSize(8).allSatisfy(b ->
                assertThat(b.earnedAt()).isEqualTo(b.code().equals("ROOKIE") ? EARNED : null));
    }

    @Test
    void lich_su_nhat_tuan_lay_mot_lan_va_co_gioi_han() {
        assertThat(service.get(2L, null).weeklyTitles()).singleElement().satisfies(w -> {
            assertThat(w.weekStart()).isEqualTo(WEEK);
            assertThat(w.points()).isEqualTo(14);
        });
        verify(champions).findByUserIdOrderByWeekStartDesc(2L, WeeklyChampionRepository.LATEST);
        assertThat(WeeklyChampionRepository.LATEST.getPageSize()).isEqualTo(12);
    }

    /** Danh sach truong dong: them truong moi vao ho so cong khai thi phai xem lai co lo gi khong. */
    @Test
    void phan_hoi_khong_lo_email_du_doan_dang_cho_hay_cot_moc_ca_nhan() throws Exception {
        String body = json.writeValueAsString(service.get(2L, null));
        assertThat(body).doesNotContain("example.com").doesNotContain("an.that").doesNotContain("email");
        List<String> fields = new ArrayList<>();
        JsonNode root = json.readTree(body);
        root.fieldNames().forEachRemaining(fields::add);
        assertThat(fields).containsExactlyInAnyOrder("id", "name", "isAdmin", "avatarUrl", "coverUrl", "coverPos", "coverX",
                "coverZoom", "joinedAt", "totalPoints", "totalPredictions", "exactScores", "hitRate", "friendsCount",
                "favorites", "pointsTimeline", "weeklyWins", "badges", "relation", "analytics", "weeklyTitles");
        fields.clear();
        root.get("weeklyTitles").get(0).fieldNames().forEachRemaining(fields::add);
        assertThat(fields).containsExactlyInAnyOrder("weekStart", "points", "awardedAt");
    }
}
