package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.dto.PredictionAnalyticsDto;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.FavoriteTeamRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository.SettledRow;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.repository.WeeklyChampionRepository;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

/** So lieu gop tren ho so cong khai: dung dinh nghia, khong lo tung du doan, khong them truy van. */
class PredictionAnalyticsTest {

    private final ObjectMapper json = new ObjectMapper();

    private static SettledRow row(int points, Boolean doubled, String competition) {
        return new SettledRow() {
            @Override public Integer getPoints() { return points; }
            @Override public Boolean getDoubled() { return doubled; }
            @Override public String getCompetition() { return competition; }
        };
    }

    @Test
    void tach_diem_goc_diem_nhan_va_x2_ke_ca_x2_bi_truot() {
        // x2 trung ti so, x2 truot, x2 dung ket qua, thuong: 3, 1, 0
        var a = PredictionAnalytics.summarize(List.of(row(6, true, "PL"), row(0, true, "PL"), row(2, true, "CL"),
                row(3, false, "PL"), row(1, null, "CL"), row(0, false, "PL")));
        assertThat(a.awardedPoints()).isEqualTo(12);
        assertThat(a.basePoints()).isEqualTo(8);
        assertThat(a.bonusPoints()).isEqualTo(4);
        assertThat(a.x2()).isEqualTo(new PredictionAnalyticsDto.X2(3, 2));
        assertThat(a.recent()).isEqualTo(new PredictionAnalyticsDto.Recent(6, 2, 2, 2, 8));
        assertThat(a.groups()).isEqualTo(new PredictionAnalyticsDto.Groups(1, 1)); // du doan thu 6 chua du cum
        assertThat(a.currentStreak()).isZero();
        assertThat(a.longestStreak()).isEqualTo(3);
        assertThat(a.competitions()).containsExactly(new PredictionAnalyticsDto.Competition("PL", 4, 2, 2, 6),
                new PredictionAnalyticsDto.Competition("CL", 2, 2, 0, 2));
    }

    @Test
    void khop_bo_du_lieu_chung_voi_frontend() throws Exception {
        JsonNode cases = json.readTree(getClass().getResourceAsStream("/prediction-analytics-cases.json"));
        assertThat(cases.size()).isGreaterThan(5);
        for (JsonNode c : cases) {
            List<SettledRow> rows = new ArrayList<>();
            c.get("rows").forEach(r -> rows.add(row(r.get("points").asInt(), r.get("doubled").asBoolean(),
                    r.get("competition").asText())));
            JsonNode actual = json.readTree(json.writeValueAsString(PredictionAnalytics.summarize(rows)));
            assertThat(actual).as(c.get("name").asText()).isEqualTo(c.get("expected"));
        }
    }

    @Test
    void ho_so_cong_khai_chi_them_so_dem_va_khong_them_truy_van() {
        User user = new User("a@example.com", "hash");
        user.setRole(Role.USER);
        org.springframework.test.util.ReflectionTestUtils.setField(user, "id", 5L);
        var users = mock(UserRepository.class);
        when(users.findById(5L)).thenReturn(Optional.of(user));
        var predictions = mock(PredictionRepository.class);
        List<SettledRow> rows = List.of(row(3, false, "PL"), row(0, true, "PL"));
        when(predictions.findSettledOrderByDate(5L)).thenReturn(rows);
        var friends = mock(FriendshipService.class);
        when(friends.relationWith(any(), anyLong())).thenReturn(FriendshipService.Relation.NONE);

        var dto = new PublicProfileService(users, predictions, mock(BadgeService.class), friends,
                mock(FavoriteTeamRepository.class), mock(WeeklyChampionRepository.class)).get(5L, null);

        assertThat(dto.pointsTimeline()).containsExactly(3, 0); // truong cu giu nguyen
        assertThat(dto.hitRate()).isEqualTo(50);
        assertThat(dto.analytics().x2()).isEqualTo(new PredictionAnalyticsDto.X2(1, 0));
        verify(predictions, times(1)).findProfileStats(5L);
        verify(predictions, times(1)).findSettledOrderByDate(5L);
        verifyNoMoreInteractions(predictions);
    }
}
