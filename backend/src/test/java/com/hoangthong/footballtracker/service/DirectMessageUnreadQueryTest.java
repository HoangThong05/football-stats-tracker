package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.entity.DirectMessage;
import com.hoangthong.footballtracker.entity.DmConversationPref;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.DirectMessageRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * So tin chua doc phai khop voi hop thu, chay tren PostgreSQL that. CHI mot database tam tren may, khong bao gio Neon:
 * FDC_TEST_PORT=5499 mvn test -Dtest=DirectMessageUnreadQueryTest
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIfEnvironmentVariable(named = "FDC_TEST_PORT", matches = "\\d+")
class DirectMessageUnreadQueryTest {

    @DynamicPropertySource
    static void db(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", () -> "jdbc:postgresql://localhost:" + System.getenv("FDC_TEST_PORT") + "/postgres");
        r.add("spring.datasource.username", () -> "postgres");
        r.add("spring.datasource.password", () -> "");
        r.add("spring.jpa.hibernate.ddl-auto", () -> "update");
    }

    @Autowired private TestEntityManager em;
    @Autowired private DirectMessageRepository messages;

    @Test
    void deletedConversationDoesNotKeepTheUnreadDotOn() {
        User me = em.persist(new User("me@example.com", "hash"));
        User an = em.persist(new User("an@example.com", "hash"));
        User binh = em.persist(new User("binh@example.com", "hash"));
        em.persist(new DirectMessage(an, me, "cu", null));
        em.persist(new DirectMessage(binh, me, "tin cua Binh", null));
        em.persist(new DirectMessage(me, an, "tin minh gui", null));
        em.flush();
        assertThat(messages.countUnread(me.getId())).isEqualTo(2);

        // Nguoi KHAC xoa hoi thoai cua ho: khong anh huong so cua minh
        DmConversationPref other = new DmConversationPref(an, me.getId());
        other.setClearedAt(Instant.now().plusSeconds(60));
        em.persist(other);
        DmConversationPref mine = new DmConversationPref(me, an.getId());
        mine.setMuted(true);
        em.persist(mine);
        em.flush();
        assertThat(messages.countUnread(me.getId())).isEqualTo(2);

        mine.setClearedAt(Instant.now());
        em.flush();
        assertThat(messages.countUnread(me.getId())).isEqualTo(1);

        // Tin moi sau khi xoa van duoc dem
        mine.setClearedAt(Instant.now().minusSeconds(60));
        em.flush();
        assertThat(messages.countUnread(me.getId())).isEqualTo(2);

        messages.markConversationRead(me.getId(), binh.getId(), Instant.now());
        assertThat(messages.countUnread(me.getId())).isEqualTo(1);
    }
}
