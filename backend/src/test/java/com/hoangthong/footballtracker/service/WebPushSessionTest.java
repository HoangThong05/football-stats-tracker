package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.entity.PushSubscription;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.PushSubscriptionRepository;
import nl.martijndwars.webpush.Notification;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.security.Security;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Noi dung tin nhan rieng chi toi thiet bi con phien dang nhap. Kenh gui la gia: kiem noi dung TRUOC khi ma hoa, khong goi mang. */
class WebPushSessionTest {

    private static final Duration SESSION = Duration.ofHours(24);
    private static final String P256 = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM";
    private static final String PHONE = "https://fcm.googleapis.com/fcm/send/phone";
    private static final String LAPTOP = "https://fcm.googleapis.com/fcm/send/laptop";

    private final PushSubscriptionRepository repo = mock(PushSubscriptionRepository.class);
    private final Map<String, Notification> sent = new LinkedHashMap<>();
    private final User to = new User("to@example.com", "hash");
    private WebPushService push;

    @BeforeEach
    void setUp() {
        if (Security.getProvider("BC") == null) Security.addProvider(new BouncyCastleProvider());
        ReflectionTestUtils.setField(to, "id", 7L);
        push = new WebPushService(repo, "", "", "mailto:x@y.z", SESSION.toMillis());
        ReflectionTestUtils.setField(push, "enabled", true);
        ReflectionTestUtils.setField(push, "pushService",
                (WebPushService.PushTransport) n -> { sent.put(n.getEndpoint(), n); return 201; });
    }

    private PushSubscription device(String endpoint, Duration sessionAge) {
        return new PushSubscription(to, endpoint, P256, "tBHItJI5svbpez7KI4CCXg", Instant.now().minus(sessionAge));
    }

    private JsonNode payload(String endpoint) throws Exception {
        return new ObjectMapper().readTree(sent.get(endpoint).getPayload());
    }

    @Test
    void expiredDeviceGetsNoSenderAndNoContentWhileTheOtherDeviceStillDoes() throws Exception {
        when(repo.findByUserId(7L)).thenReturn(List.of(device(PHONE, Duration.ofHours(25)), device(LAPTOP, Duration.ofHours(1))));
        push.sendDirectMessage(to, "An Nguyen", "noi dung bi mat", 42);

        assertThat(new String(sent.get(PHONE).getPayload(), java.nio.charset.StandardCharsets.UTF_8))
                .doesNotContain("An Nguyen", "bi mat", "42");
        assertThat(payload(PHONE).get("text").asText()).isEqualTo("locked");

        assertThat(payload(LAPTOP).get("title").asText()).isEqualTo("An Nguyen");
        assertThat(payload(LAPTOP).get("body").asText()).isEqualTo("noi dung bi mat");
        assertThat(payload(LAPTOP).get("url").asText()).isEqualTo("/?dm=42");
        assertThat(payload(LAPTOP).has("text")).isFalse();
    }

    @Test
    void contentIsNotHeldByThePushServicePastTheEndOfTheSession() {
        when(repo.findByUserId(7L)).thenReturn(List.of(device(PHONE, Duration.ofHours(23))));
        push.sendDirectMessage(to, "An", "x", 42);
        assertThat(sent.get(PHONE).getTTL()).isBetween(3_500, 3_600);
    }

    @Test
    void exactEndOfSessionCountsAsExpired() throws Exception {
        when(repo.findByUserId(7L)).thenReturn(List.of(device(PHONE, SESSION)));
        push.sendDirectMessage(to, "An", "x", 42);
        assertThat(payload(PHONE).get("text").asText()).isEqualTo("locked");
    }

    @Test
    void imageOnlyMessageCarriesAKeyForTheDeviceLanguage() throws Exception {
        when(repo.findByUserId(7L)).thenReturn(List.of(device(PHONE, Duration.ZERO)));
        push.sendDirectMessage(to, "An", null, 42);
        assertThat(payload(PHONE).get("text").asText()).isEqualTo("image");
        assertThat(payload(PHONE).get("title").asText()).isEqualTo("An");
        assertThat(payload(PHONE).get("body").asText()).isNotBlank(); // service worker cu / chua luu ban dich
    }

    @Test
    void otherNotificationsStillReachADeviceAfterTheSessionExpired() throws Exception {
        when(repo.findByUserId(7L)).thenReturn(List.of(device(PHONE, Duration.ofDays(3))));
        push.sendToUser(to, "Sap da", "Arsenal - Chelsea", "/");
        assertThat(payload(PHONE).get("body").asText()).isEqualTo("Arsenal - Chelsea");
    }

    @Test
    void lockedAccountGetsNothing() {
        to.setEnabled(false);
        when(repo.findByUserId(7L)).thenReturn(List.of(device(PHONE, Duration.ZERO)));
        push.sendDirectMessage(to, "An", "x", 42);
        push.sendToUser(to, "T", "B", "/");
        assertThat(sent).isEmpty();
    }
}
