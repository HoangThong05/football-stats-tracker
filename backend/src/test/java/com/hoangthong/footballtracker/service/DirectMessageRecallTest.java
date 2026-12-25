package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.DirectMessageDto;
import com.hoangthong.footballtracker.entity.DirectMessage;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.DirectMessageRepository;
import com.hoangthong.footballtracker.repository.DmConversationPrefRepository;
import com.hoangthong.footballtracker.repository.DmReactionRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Tin da thu hoi khong duoc lo noi dung qua bat ky truong nao cua API: chinh tin do, trich dan, hop thu. */
class DirectMessageRecallTest {

    private static final String BI_MAT = "noi dung da thu hoi";
    private static final String ANH = "https://res.cloudinary.com/x/image/upload/v1/anh-bi-mat.jpg";

    private final DirectMessageRepository repo = mock(DirectMessageRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final User an = user(1, "an@example.com");
    private final User binh = user(2, "binh@example.com");
    private DirectMessageService service;

    @BeforeEach
    void setUp() {
        FriendshipService friends = mock(FriendshipService.class);
        when(friends.relationWith(any(), anyLong())).thenReturn(FriendshipService.Relation.FRIENDS);
        service = new DirectMessageService(repo, mock(DmReactionRepository.class), mock(DmConversationPrefRepository.class),
                users, friends, mock(WebPushService.class));
    }

    private User user(long id, String email) {
        User u = new User(email, "hash");
        ReflectionTestUtils.setField(u, "id", id);
        when(users.findByEmail(email)).thenReturn(Optional.of(u));
        when(users.findById(id)).thenReturn(Optional.of(u));
        return u;
    }

    private DirectMessage tin(long id, User from, User to, String content, String image, DirectMessage replyTo) {
        DirectMessage m = new DirectMessage(from, to, content, image);
        ReflectionTestUtils.setField(m, "id", id);
        m.setReplyTo(replyTo);
        return m;
    }

    private List<DirectMessageDto.Message> hoiThoai(String email, long other, DirectMessage... msgs) {
        when(repo.findConversation(anyLong(), anyLong())).thenReturn(List.of(msgs));
        return service.conversation(email, other);
    }

    @Test
    void tra_loi_tin_da_thu_hoi_khong_con_trich_dan_o_ca_hai_phia() {
        DirectMessage goc = tin(10, an, binh, BI_MAT, ANH, null);
        DirectMessage traLoi = tin(11, binh, an, "ok", null, goc);

        assertThat(hoiThoai("binh@example.com", 1, goc, traLoi).get(1).replyToText()).isEqualTo(BI_MAT);

        goc.recall();
        for (var msgs : List.of(hoiThoai("an@example.com", 2, goc, traLoi), hoiThoai("binh@example.com", 1, goc, traLoi))) {
            assertThat(msgs).hasSize(2);
            assertThat(msgs.toString()).doesNotContain(BI_MAT).doesNotContain("anh-bi-mat");
            assertThat(msgs.get(0).recalled()).isTrue();
            assertThat(msgs.get(1).content()).isEqualTo("ok");
            assertThat(msgs.get(1).replyToId()).isNull();
            assertThat(msgs.get(1).replyToText()).isNull();
            assertThat(msgs.get(1).replyToMine()).isFalse();
        }
        // Quan he trong database khong doi
        assertThat(traLoi.getReplyTo()).isSameAs(goc);
    }

    @Test
    void hop_thu_khong_hien_noi_dung_hay_anh_cua_tin_cuoi_da_thu_hoi() {
        DirectMessage cuoi = tin(10, an, binh, BI_MAT, ANH, null);
        when(repo.findPartnerIds(2)).thenReturn(List.of(1L));
        when(repo.findLatestBetween(anyLong(), anyLong(), any())).thenReturn(List.of(cuoi));

        assertThat(service.conversations("binh@example.com").get(0).lastContent()).isEqualTo(BI_MAT);

        cuoi.recall();
        var dong = service.conversations("binh@example.com").get(0);
        assertThat(dong.lastContent()).isEmpty();
        assertThat(dong.lastHasImage()).isFalse();
    }
}
