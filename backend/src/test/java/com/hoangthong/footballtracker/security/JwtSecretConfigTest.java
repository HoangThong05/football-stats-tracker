package com.hoangthong.footballtracker.security;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import java.io.IOException;
import java.io.InputStream;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * SR-02: thieu khoa ky JWT thi app phai DUNG luc khoi dong, khong duoc lui ve mot khoa co san trong ma nguon.
 * Dung chinh application.properties cua app, chi dat bien JWT_SECRET.
 */
class JwtSecretConfigTest {

    private static final String VALID = "khoa-chi-dung-cho-test-dai-hon-32-ky-tu!";

    private final ApplicationContextRunner app = new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer())
            .withBean(JwtService.class);

    /** Dat lai gia tri du phong vao file cau hinh la mo lai dung lo hong cu. */
    @Test
    void cau_hinh_khong_co_khoa_du_phong() throws IOException {
        Properties p = new Properties();
        try (InputStream in = getClass().getResourceAsStream("/application.properties")) {
            p.load(in);
        }
        assertThat(p.getProperty("app.jwt.secret")).isEqualTo("${JWT_SECRET:}");
    }

    @Test
    void khong_dat_khoa_thi_khong_khoi_dong_duoc() {
        assertThatThrownBy(() -> new JwtService(null, 1000))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("JWT_SECRET");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "ngan-qua", "31-ky-tu-van-la-chua-du-dau-nhe"})
    void khoa_trong_hoac_qua_ngan_thi_context_khong_khoi_dong(String secret) {
        app.withPropertyValues("JWT_SECRET=" + secret).run(context -> {
            assertThat(context).hasFailed();
            Throwable root = context.getStartupFailure();
            while (root.getCause() != null) root = root.getCause();
            assertThat(root).isInstanceOf(IllegalStateException.class).hasMessageContaining("JWT_SECRET");
            // Thong bao loi vao log cua may chu -> khong duoc mang theo gia tri khoa
            if (!secret.isBlank()) assertThat(root.getMessage()).doesNotContain(secret);
        });
    }

    @Test
    void khoa_hop_le_thi_khoi_dong_va_ky_duoc_token() {
        app.withPropertyValues("JWT_SECRET=" + VALID).run(context -> {
            assertThat(context).hasNotFailed();
            String token = context.getBean(JwtService.class).generateToken(1L, "an@example.com", "USER", 3);
            // Khoa van duoc hieu nhu cu (UTF-8 thang, khong giai Base64): token cu con dung sau khi nang cap
            var claims = new JwtService(VALID, 1000).parseClaims(token);
            assertThat(claims.getSubject()).isEqualTo("an@example.com");
            assertThat(JwtService.tokenVersionOf(claims)).isEqualTo(3);
        });
    }
}
