package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.entity.LeagueMember;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.entity.MiniLeague;
import com.hoangthong.footballtracker.entity.Prediction;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.LeagueMemberRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.WeeklyChampionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cac truy van xep hang / cham diem bo qua ADMIN, chay tren PostgreSQL that. CHI mot database tam tren may, khong bao gio
 * Neon: FDC_TEST_PORT=5499 mvn test -Dtest=AdminIsolationQueryTest
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIfEnvironmentVariable(named = "FDC_TEST_PORT", matches = "\\d+")
class AdminIsolationQueryTest {

    @DynamicPropertySource
    static void db(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", () -> "jdbc:postgresql://localhost:" + System.getenv("FDC_TEST_PORT") + "/postgres");
        r.add("spring.datasource.username", () -> "postgres");
        r.add("spring.datasource.password", () -> "");
        r.add("spring.jpa.hibernate.ddl-auto", () -> "update");
    }

    @Autowired private TestEntityManager em;
    @Autowired private PredictionRepository predictions;
    @Autowired private LeagueMemberRepository members;
    @Autowired private WeeklyChampionRepository champions;

    private User admin;
    private User an;
    private User binh;
    private MatchFixture lastWeek;

    private User user(String name, Role role) {
        User u = new User(name + "@example.com", "hash");
        u.setRole(role);
        return em.persist(u);
    }

    private void pick(User u, MatchFixture m, Integer points) {
        Prediction p = new Prediction(u, m, 1, 0);
        if (points != null) p.setPoints(points);
        em.persist(p);
    }

    @BeforeEach
    void data() {
        admin = user("admin", Role.ADMIN);
        an = user("an", Role.USER);
        binh = user("binh", Role.USER);
        ZoneId vn = ZoneId.of("Asia/Ho_Chi_Minh");
        LocalDate monday = LocalDate.now(vn).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(1);
        lastWeek = new MatchFixture(1);
        lastWeek.setCompetition("PL");
        lastWeek.setStatus("FINISHED");
        lastWeek.setUtcDate(monday.plusDays(2).atStartOfDay(vn).toInstant());
        em.persist(lastWeek);
        pick(admin, lastWeek, 6);
        pick(an, lastWeek, 3);
        pick(binh, lastWeek, 1);
        em.flush();
    }

    @Test
    void bang_xep_hang_mua_va_tuan_khong_co_admin() {
        assertThat(predictions.findLeaderboard()).extracting(PredictionRepository.LeaderboardRow::getUserId)
                .containsExactly(an.getId(), binh.getId());
        Instant at = lastWeek.getUtcDate();
        assertThat(predictions.findLeaderboardBetween(at.minusSeconds(1), at.plusSeconds(1)))
                .extracting(PredictionRepository.LeaderboardRow::getUserId).containsExactly(an.getId(), binh.getId());
    }

    @Test
    void du_doan_da_cham_cho_ho_so_xep_cu_truoc_cung_gio_thi_theo_id_va_bo_qua_dang_cho() {
        for (int id : new int[]{13, 12, 11, 14}) { // luu lon xon; 11-13 cung gio, 14 chua cham
            MatchFixture m = new MatchFixture(id);
            m.setCompetition(id == 12 ? "CL" : "PD");
            m.setStatus("FINISHED");
            m.setUtcDate(lastWeek.getUtcDate().plusSeconds(3600));
            em.persist(m);
            Prediction p = new Prediction(binh, m, 1, 0);
            if (id != 14) p.setPoints(id == 12 ? 0 : 1);
            if (id == 12) p.setDoubled(true);
            em.persist(p);
        }
        em.flush();
        assertThat(predictions.findSettledOrderByDate(binh.getId()))
                .extracting(r -> r.getCompetition() + ":" + r.getPoints() + ":" + Boolean.TRUE.equals(r.getDoubled()))
                .containsExactly("PL:1:false", "PD:1:false", "CL:0:true", "PD:1:false");
    }

    @Test
    void nhat_tuan_trao_cho_nguoi_choi_cao_nhat_du_admin_nhieu_diem_hon() {
        new WeeklyChampionService(predictions, champions).awardLastCompletedWeek();
        assertThat(champions.findAll()).singleElement().satisfies(c -> {
            assertThat(c.getUserId()).isEqualTo(an.getId());
            assertThat(c.getPoints()).isEqualTo(3);
        });
    }

    @Test
    void bang_diem_va_du_doan_cua_phong_khong_co_admin() {
        MiniLeague room = em.persist(new MiniLeague("Phong", "ABC123", admin));
        for (User u : List.of(admin, an, binh)) em.persist(new LeagueMember(room, u));
        em.flush();
        assertThat(members.findLeaderboard(room.getId())).extracting(r -> r[0]).containsExactly(an.getId(), binh.getId());
        assertThat(predictions.findRevealedForUsers(List.of(admin.getId(), an.getId()), Instant.now(), Instant.EPOCH))
                .extracting(p -> p.getUser().getId()).containsExactly(an.getId());
    }

    @Test
    void du_doan_cho_cham_cua_admin_khong_duoc_cham_va_khong_bi_xoa() {
        MatchFixture other = new MatchFixture(2);
        other.setCompetition("PL");
        other.setStatus("FINISHED");
        other.setUtcDate(Instant.now().minusSeconds(9000));
        em.persist(other);
        pick(admin, other, null);
        pick(an, other, null);
        em.flush();
        assertThat(predictions.findUnscoredByCompetitors(other)).extracting(p -> p.getUser().getId()).containsExactly(an.getId());
        assertThat(predictions.findByUserIdWithMatch(admin.getId())).hasSize(2);
    }

    @Test
    void ha_vai_tro_admin_ve_user_thi_duoc_xep_hang_lai() {
        admin.setRole(Role.USER);
        em.flush();
        assertThat(predictions.findLeaderboard()).hasSize(3);
    }
}
