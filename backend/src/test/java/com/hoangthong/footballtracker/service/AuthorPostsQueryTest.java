package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.hoangthong.footballtracker.controller.ForumController;
import com.hoangthong.footballtracker.dto.ForumDto;
import com.hoangthong.footballtracker.entity.ForumPost;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.CommentReactionRepository;
import com.hoangthong.footballtracker.repository.ForumCommentRepository;
import com.hoangthong.footballtracker.repository.ForumPostRepository;
import com.hoangthong.footballtracker.repository.ModerationNoticeRepository;
import com.hoangthong.footballtracker.repository.PostLikeRepository;
import com.hoangthong.footballtracker.repository.PostReportRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/** Loc bai theo tac gia (?author=) tren PostgreSQL that. Chi database tam: xem AdminIsolationQueryTest. */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIfEnvironmentVariable(named = "FDC_TEST_PORT", matches = "\\d+")
class AuthorPostsQueryTest {

    @DynamicPropertySource
    static void db(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", () -> "jdbc:postgresql://localhost:" + System.getenv("FDC_TEST_PORT") + "/postgres");
        r.add("spring.datasource.username", () -> "postgres");
        r.add("spring.datasource.password", () -> "");
        r.add("spring.jpa.hibernate.ddl-auto", () -> "update");
    }

    @Autowired private TestEntityManager em;
    @Autowired private ForumPostRepository posts;
    @Autowired private ForumCommentRepository comments;
    @Autowired private PostLikeRepository likes;
    @Autowired private PostReportRepository reports;
    @Autowired private UserRepository users;
    @Autowired private ModerationNoticeRepository notices;
    @Autowired private CommentReactionRepository commentReactions;

    private ForumController api;
    private User an;
    private User binh;

    private User user(String name, Role role) {
        User u = new User(name + "@example.com", "hash");
        u.setRole(role);
        return em.persist(u);
    }

    private ForumPost post(User author, String content, Instant at) {
        ForumPost p = new ForumPost(author, content, null);
        ReflectionTestUtils.setField(p, "createdAt", at);
        return em.persist(p);
    }

    @BeforeEach
    void setUp() {
        api = new ForumController(new ForumService(posts, comments, likes, reports, users, notices, commentReactions,
                mock(WebPushService.class), mock(MentionService.class)), null);
        an = user("an", Role.USER);
        binh = user("binh", Role.USER);
        user("admin", Role.ADMIN);
    }

    private static List<String> contents(List<ForumDto.Post> feed) {
        return feed.stream().map(ForumDto.Post::content).toList();
    }

    @Test
    void chi_bai_cua_tac_gia_moi_truoc_va_khong_bao_gio_co_bai_an_hay_da_xoa() {
        Instant t = Instant.parse("2026-12-01T00:00:00Z");
        post(an, "cu", t);
        post(binh, "cua binh", t.plusSeconds(5));
        post(an, "moi", t.plusSeconds(10));
        post(an, "bi an", t.plusSeconds(20)).setHidden(true);
        ForumPost removed = post(an, "da xoa", t.plusSeconds(30));
        em.flush();
        em.remove(removed);
        em.flush();

        // Khach, chinh tac gia va ADMIN deu thay nhu nhau
        for (String viewer : new String[]{null, "an@example.com", "admin@example.com"}) {
            assertThat(contents(api.feed(viewer, 0, an.getId()))).containsExactly("moi", "cu");
        }
        assertThat(api.feed(null, 0, 999_999L)).isEmpty();
        // Khong truyen author: bang tin nhu cu
        assertThat(contents(api.feed(null, 0, null))).containsExactly("moi", "cua binh", "cu");
    }

    @Test
    void phan_trang_20_bai_khong_lap_khong_sot_ke_ca_khi_dang_cung_luc() {
        Instant same = Instant.parse("2026-12-01T00:00:00Z");
        for (int i = 0; i < 45; i++) post(an, "bai " + i, same);
        em.flush();

        List<Long> seen = new ArrayList<>();
        for (int page = 0; page < 4; page++) {
            List<ForumDto.Post> feed = api.feed(null, page, an.getId());
            assertThat(feed).hasSize(new int[]{20, 20, 5, 0}[page]);
            feed.forEach(p -> seen.add(p.id()));
        }
        assertThat(seen).hasSize(45).doesNotHaveDuplicates();
    }

    @Test
    void phan_hoi_khong_co_email() throws Exception {
        post(an, "xin chao", Instant.now());
        em.flush();
        String json = new ObjectMapper().registerModule(new JavaTimeModule()).writeValueAsString(api.feed(null, 0, an.getId()));
        assertThat(json).contains("xin chao").doesNotContain("example.com").doesNotContain("email");
    }
}
