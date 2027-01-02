package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.config.SecurityConfig;
import com.hoangthong.footballtracker.config.WebCorsConfig;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.JwtService;
import com.hoangthong.footballtracker.service.LegalService;
import com.hoangthong.footballtracker.service.MaintenanceService;
import com.hoangthong.footballtracker.service.WebPushService;
import com.hoangthong.footballtracker.service.WriteRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Dang ky thong bao day mang theo gio bat dau PHIEN (gio phat token), va phien het han / bi thu hoi khong dang ky duoc. */
@WebMvcTest(controllers = PushController.class)
@Import({SecurityConfig.class, WebCorsConfig.class, JwtAuthFilter.class, JwtService.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-key-phai-dai-toi-thieu-32-ky-tu!!",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origin=http://localhost:5173"
})
class PushSubscribeSessionTest {

    private static final String SECRET = "test-secret-key-phai-dai-toi-thieu-32-ky-tu!!";
    private static final String BODY = "{\"endpoint\":\"https://fcm.googleapis.com/x\",\"keys\":{\"p256dh\":\"p\",\"auth\":\"a\"}}";

    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwt;
    @MockBean private WebPushService push;
    @MockBean private UserRepository users;
    @MockBean private WriteRateLimiter limiter;
    @MockBean private LegalService legal;
    @MockBean private MaintenanceService maintenance;

    private final User user = new User("an@example.com", "hash");

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(user, "id", 7L);
        when(users.findByEmail("an@example.com")).thenReturn(Optional.of(user));
    }

    private int subscribe(String token) throws Exception {
        return mvc.perform(post("/api/push/subscribe").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(BODY)).andReturn().getResponse().getStatus();
    }

    private void verifyNothingStored() {
        verify(push, never()).subscribe(any(), anyString(), anyString(), anyString(), any());
    }

    @Test
    void storesWhenTheSessionStartedNotWhenTheButtonWasPressed() throws Exception {
        String token = jwt.generateToken(7L, "an@example.com", "USER", 0);
        Instant issued = jwt.parseClaims(token).getIssuedAt().toInstant();
        Thread.sleep(1100); // gio phat token tinh theo giay
        assertThat(subscribe(token)).isEqualTo(200);
        ArgumentCaptor<Instant> start = ArgumentCaptor.forClass(Instant.class);
        verify(push).subscribe(eq(user), anyString(), anyString(), anyString(), start.capture());
        assertThat(start.getValue()).isEqualTo(issued);
    }

    @Test
    void expiredTokenCannotSubscribe() throws Exception {
        assertThat(subscribe(new JwtService(SECRET, -1000).generateToken(7L, "an@example.com", "USER", 0))).isIn(401, 403);
        verifyNothingStored();
    }

    @Test
    void revokedTokenCannotSubscribe() throws Exception {
        String token = jwt.generateToken(7L, "an@example.com", "USER", 0);
        user.bumpTokenVersion(); // doi / dat lai mat khau
        assertThat(subscribe(token)).isIn(401, 403);
        verifyNothingStored();
    }

    @Test
    void lockedAccountCannotSubscribe() throws Exception {
        String token = jwt.generateToken(7L, "an@example.com", "USER", 0);
        user.setEnabled(false);
        assertThat(subscribe(token)).isIn(401, 403);
        verifyNothingStored();
    }
}
