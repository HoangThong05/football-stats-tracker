package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.config.SecurityConfig;
import com.hoangthong.footballtracker.config.WebCorsConfig;
import com.hoangthong.footballtracker.controller.AuthController;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.PushSubscriptionRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.JwtService;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Consumer;
import java.util.function.Predicate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * SR-01: dang nhap Google khong duoc tu nhap vao tai khoan mat khau chi vi trung email.
 *
 * Di qua HTTP that: bo loc bao mat, AuthController, AuthService, GoogleAuthService. Token Google duoc ky bang khoa RSA
 * rieng cua test nen chu ky va han van bi kiem that; chi bang app_user la gia lap trong bo nho.
 */
@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, WebCorsConfig.class, JwtAuthFilter.class, JwtService.class, AuthService.class,
        RateLimiterService.class, RegistrationService.class, LegalService.class, GoogleAccountLinkingTest.Config.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-key-phai-dai-toi-thieu-32-ky-tu!!",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origin=http://localhost:5173"
})
class GoogleAccountLinkingTest {

    private static final String CLIENT_ID = "app-cua-minh";
    private static final KeyPair GOOGLE = rsa();
    private static int soEmail;

    @TestConfiguration
    static class Config {
        @Bean
        GoogleAuthService googleAuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt, LegalService legal) {
            return new GoogleAuthService(users, encoder, jwt, legal, CLIENT_ID,
                    NimbusJwtDecoder.withPublicKey((RSAPublicKey) GOOGLE.getPublic()).build());
        }
    }

    @Autowired
    private MockMvc mvc;
    @Autowired
    private PasswordEncoder encoder;
    @Autowired
    private ObjectMapper json;
    @Autowired
    private RegistrationService registration;

    @MockBean
    private UserRepository users;
    @MockBean
    private PushSubscriptionRepository push;
    @MockBean
    private EmailService email;
    @MockBean
    private MaintenanceService maintenance;
    @MockBean
    private com.hoangthong.footballtracker.repository.PendingRegistrationRepository pendingRegistrations;
    @MockBean
    private com.hoangthong.footballtracker.repository.RegistrationOtpSendRepository otpSends;

    @MockBean
    private com.hoangthong.footballtracker.repository.LegalConfirmationRepository legalConfirmations;

    private final List<User> table = new ArrayList<>();
    private String mail;

    @BeforeEach
    void bangTaiKhoanTrongBoNho() {
        mail = "nguoi" + (++soEmail) + "@gmail.com"; // email moi cho moi test: bo dem gioi han dang nhap dung chung
        when(users.findByEmail(any())).thenAnswer(i -> find(u -> u.getEmail().equals(i.getArgument(0))));
        when(users.existsByEmail(any())).thenAnswer(i -> find(u -> u.getEmail().equals(i.getArgument(0))).isPresent());
        when(users.findByGoogleSub(any())).thenAnswer(i -> find(u -> Objects.equals(u.getGoogleSub(), i.getArgument(0))));
        when(users.findByResetToken(any())).thenAnswer(i -> find(u -> Objects.equals(u.getResetToken(), i.getArgument(0))));
        when(users.save(any())).thenAnswer(i -> insertOrUpdate(i.getArgument(0)));
        when(users.linkGoogle(anyLong(), anyString(), anyString(), any())).thenAnswer(i -> {
            User u = find(x -> x.getId().equals(i.getArgument(0))).orElseThrow();
            if (u.getGoogleSub() != null || !u.getPasswordHash().equals(i.getArgument(2))) return 0;
            ReflectionTestUtils.setField(u, "googleSub", i.getArgument(1));
            if (u.getEmailVerifiedAt() == null) ReflectionTestUtils.setField(u, "emailVerifiedAt", i.getArgument(3));
            return 1;
        });
        when(users.markEmailVerified(anyLong(), any())).thenAnswer(i -> {
            User u = find(x -> x.getId().equals(i.getArgument(0))).orElseThrow();
            if (u.getEmailVerifiedAt() == null) ReflectionTestUtils.setField(u, "emailVerifiedAt", i.getArgument(1));
            return 1;
        });
    }

    // ===== B1.1C: duong dang ky cu da dong, email khong phan biet hoa thuong =====

    @Test
    void dang_ky_cu_tra_410_va_khong_tao_tai_khoan() throws Exception {
        MvcResult r = send("/api/auth/register", Map.of("email", mail, "password", "MatKhau123"));
        assertThat(r.getResponse().getStatus()).isEqualTo(410);
        assertThat(r.getResponse().getContentAsString()).doesNotContain("token");
        assertThat(table).isEmpty();
    }

    @Test
    void email_viet_hoa_va_khoang_trang_van_la_mot_tai_khoan() throws Exception {
        register("MatKhau123");
        String hoa = "  " + mail.toUpperCase() + " ";
        assertThat(send("/api/auth/login", Map.of("email", hoa, "password", "MatKhau123")).getResponse().getStatus())
                .isEqualTo(200);
        // Google gui email viet hoa: van tim dung tai khoan cu (phai xac nhan), khong tao tai khoan thu hai
        MvcResult g = google(googleToken(GOOGLE, "sub-hoa", c -> c.claim("email", mail.toUpperCase())), null);
        assertThat(g.getResponse().getStatus()).isEqualTo(409);
        assertThat(table).hasSize(1);
        assertThat(google(googleToken(GOOGLE, "sub-hoa", c -> c.claim("email", mail.toUpperCase())), "MatKhau123")
                .getResponse().getStatus()).isEqualTo(200);
        assertThat(table).hasSize(1);
        assertThat(table.get(0).getGoogleSub()).isEqualTo("sub-hoa");
    }

    // ===== Kiem tra danh tinh Google =====

    @Test
    void token_google_khong_dat_thi_401_va_khong_tao_tai_khoan() throws Exception {
        KeyPair keGia = rsa();
        List<String> hong = List.of(
                "khong-phai-token",
                googleToken(keGia, "s1", c -> { }),
                googleToken(GOOGLE, "s1", c -> c.expirationTime(new Date(System.currentTimeMillis() - 3_600_000))),
                googleToken(GOOGLE, "s1", c -> c.issuer("https://ke-gia-mao.example")),
                googleToken(GOOGLE, "s1", c -> c.audience("app-khac")),
                googleToken(GOOGLE, "s1", c -> c.claim("email_verified", false)),
                googleToken(GOOGLE, "s1", c -> c.claim("email_verified", null)),
                googleToken(GOOGLE, "s1", c -> c.claim("email", null)),
                googleToken(GOOGLE, null, c -> { }),
                googleToken(GOOGLE, "  ", c -> { }),
                googleToken(GOOGLE, "x".repeat(256), c -> { }));

        for (String token : hong) {
            assertThat(google(token, null).getResponse().getStatus()).as(token.substring(0, 10)).isEqualTo(401);
        }
        assertThat(table).isEmpty();
    }

    // ===== Tai khoan moi / da lien ket =====

    @Test
    void email_moi_thi_tao_tai_khoan_gan_ma_google_va_ghi_nhan_da_xac_minh() throws Exception {
        String token = token(google(googleToken("s1"), null));

        assertThat(sessionWorks(token)).isTrue();
        assertThat(table).singleElement().satisfies(u -> {
            assertThat(u.getGoogleSub()).isEqualTo("s1");
            assertThat(u.getEmailVerifiedAt()).isNotNull();
            assertThat(u.hasPassword()).isFalse();
            assertThat(u.getRole()).isEqualTo(Role.USER);
        });
    }

    @Test
    void da_lien_ket_thi_nhan_theo_ma_google_ke_ca_khi_email_ben_google_da_doi() throws Exception {
        google(googleToken("s1"), null);

        MvcResult r = google(googleToken(GOOGLE, "s1", c -> c.claim("email", "email-moi@gmail.com")), null);

        assertThat(json.readTree(body(r)).get("email").asText()).isEqualTo(mail);
        assertThat(table).hasSize(1);
    }

    @Test
    void ma_google_khac_cung_email_thi_bi_tu_choi_va_khong_thay_lien_ket_cu() throws Exception {
        google(googleToken("s1"), null);

        MvcResult r = google(googleToken("s2"), "mat-khau-bat-ky");

        expectError(r, 409, "google_account_mismatch");
        assertThat(table.get(0).getGoogleSub()).isEqualTo("s1");
    }

    // ===== Tai khoan mat khau da co =====

    @Test
    void ke_dang_ky_truoc_bang_email_nguoi_khac_khong_duoc_gi_khi_chu_that_dung_google() throws Exception {
        String tokenKeTanCong = register("KeTanCong1");

        MvcResult r = google(googleToken("chu-that"), null);

        // Khong phat phien, khong lien ket, khong lo du lieu nao cua tai khoan dang co
        expectError(r, 409, "google_link_required");
        assertThat(body(r)).doesNotContain("token").doesNotContain(mail);
        assertThat(table.get(0).getGoogleSub()).isNull();
        assertThat(table.get(0).getEmailVerifiedAt()).isNull();

        // Chu that khoi phuc qua hop thu: phien, mat khau va thiet bi nhan thong bao cua ke kia deu bi thu hoi
        resetByEmail("ChuThat123", 204);
        assertThat(sessionWorks(tokenKeTanCong)).isFalse();
        assertThat(login("KeTanCong1").getResponse().getStatus()).isEqualTo(401);
        verify(push).deleteByUserId(table.get(0).getId());

        // Khoi phuc xong van KHONG tu lien ket: phai xac nhan ro rang bang mat khau vua dat
        assertThat(table.get(0).getGoogleSub()).isNull();
        expectError(google(googleToken("chu-that"), null), 409, "google_link_required");
        assertThat(sessionWorks(token(google(googleToken("chu-that"), "ChuThat123")))).isTrue();
        assertThat(table.get(0).getGoogleSub()).isEqualTo("chu-that");
    }

    @Test
    void email_da_xac_minh_van_phai_nhap_mat_khau_moi_lien_ket() throws Exception {
        register("MatKhau123");
        resetByEmail("MatKhau456", 204);
        assertThat(table.get(0).getEmailVerifiedAt()).isNotNull();

        expectError(google(googleToken("s1"), null), 409, "google_link_required");
    }

    @Test
    void sai_mat_khau_thi_khong_lien_ket_va_dung_chung_gioi_han_voi_dang_nhap() throws Exception {
        insertOrUpdate(new User(mail, encoder.encode("MatKhau123"))); // khong dang nhap: bo dem dang nhap phai con nguyen

        for (int i = 0; i < 5; i++) assertThat(login("doan-" + i).getResponse().getStatus()).isEqualTo(401);
        for (int i = 0; i < 5; i++) expectError(google(googleToken("s1"), "doan-" + i), 401, "invalid_credentials");
        // Luot thu 11 trong 15 phut: chan ca khi mat khau dung
        expectError(google(googleToken("s1"), "MatKhau123"), 429, "rate_limited");

        assertThat(table.get(0).getGoogleSub()).isNull();
    }

    @Test
    void dung_mat_khau_thi_lien_ket_giu_nguyen_tai_khoan_va_vai_tro() throws Exception {
        String phienCu = register("MatKhau123");

        assertThat(sessionWorks(token(google(googleToken("s1"), "MatKhau123")))).isTrue();

        assertThat(table).singleElement().satisfies(u -> {
            assertThat(u.getGoogleSub()).isEqualTo("s1");
            assertThat(u.getEmailVerifiedAt()).isNotNull();
            assertThat(u.getRole()).isEqualTo(Role.USER);
            assertThat(u.hasPassword()).isTrue();
        });
        // Nguoi dung da chung minh mat khau -> khong co ly do da ho ra khoi thiet bi khac; mat khau van dung duoc
        assertThat(sessionWorks(phienCu)).isTrue();
        assertThat(login("MatKhau123").getResponse().getStatus()).isEqualTo(200);
        verify(push, never()).deleteByUserId(any());
    }

    /** Xac nhan chi co gia tri voi DUNG tai khoan mang email trong token Google, khong phai tai khoan cua nguoi goi. */
    @Test
    void mat_khau_dung_cua_tai_khoan_khac_thi_vo_tac_dung() throws Exception {
        register("MatKhauNanNhan");
        String nanNhan = mail;
        mail = "ke-khac" + soEmail + "@gmail.com";
        register("MatKhauCuaToi");

        expectError(google(googleToken(GOOGLE, "s-toi", c -> c.claim("email", nanNhan)), "MatKhauCuaToi"),
                401, "invalid_credentials");
        assertThat(table).allMatch(u -> u.getGoogleSub() == null);
    }

    // ===== Tai khoan cu truoc SR-01 =====

    @Test
    void tai_khoan_cu_tao_boi_google_vao_binh_thuong_va_duoc_gan_ma() throws Exception {
        User cu = legacy(false);

        assertThat(sessionWorks(token(google(googleToken("s1"), null)))).isTrue();
        assertThat(cu.getGoogleSub()).isEqualTo("s1");
    }

    @Test
    void tai_khoan_cu_khong_ro_nguon_goc_thi_phai_xac_nhan() throws Exception {
        User cu = legacy(null);

        expectError(google(googleToken("s1"), null), 409, "google_link_required");
        assertThat(cu.getGoogleSub()).isNull();
        assertThat(cu.getEmailVerifiedAt()).isNull();
    }

    @Test
    void tai_khoan_bi_khoa_khong_vao_va_khong_lien_ket_duoc() throws Exception {
        register("MatKhau123");
        table.get(0).setEnabled(false);
        expectError(google(googleToken("s1"), "MatKhau123"), 403, "account_disabled");
        assertThat(table.get(0).getGoogleSub()).isNull();

        table.get(0).setEnabled(true);
        google(googleToken("s1"), "MatKhau123");
        table.get(0).setEnabled(false);
        expectError(google(googleToken("s1"), null), 403, "account_disabled");
    }

    /** B1.1A: admin chua lien ket phai xac nhan, ke ca khi tai khoan mang dau "tao bang Google". */
    @Test
    void admin_tao_bang_google_chua_lien_ket_van_phai_xac_nhan() throws Exception {
        User admin = legacy(false);
        admin.setRole(Role.ADMIN);

        expectError(google(googleToken("s1"), null), 409, "google_link_required");
        expectError(google(googleToken("s1"), "doan-mat-khau"), 401, "invalid_credentials");
        assertThat(admin.getGoogleSub()).isNull();

        // Khoi phuc qua hop thu (dat mat khau that) roi xac nhan -> lien ket, van la admin, mat khau giu nguyen
        resetByEmail("MatKhauAdmin1", 204);
        assertThat(sessionWorks(token(google(googleToken("s1"), "MatKhauAdmin1")))).isTrue();
        assertThat(admin.getGoogleSub()).isEqualTo("s1");
        assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
        assertThat(login("MatKhauAdmin1").getResponse().getStatus()).isEqualTo(200);

        // Da lien ket: lan sau Google vao thang, khong hoi gi
        assertThat(sessionWorks(token(google(googleToken("s1"), null)))).isTrue();
    }

    /** Dang nhap Google thuong khong dung toi email: Brevo hong cung khong anh huong. */
    @Test
    void email_hong_khong_anh_huong_dang_nhap_google() throws Exception {
        org.mockito.Mockito.doThrow(new IllegalStateException("Brevo hong")).when(email).sendAsync(any(), any(), any());
        org.mockito.Mockito.doThrow(new IllegalStateException("Brevo hong")).when(email).send(any(), any(), any());
        legacy(false);

        assertThat(sessionWorks(token(google(googleToken("s1"), null)))).isTrue();
        assertThat(sessionWorks(token(google(googleToken("s1"), null)))).isTrue();
        mail = "nguoi-moi" + soEmail + "@gmail.com";
        assertThat(sessionWorks(token(google(googleToken("s2"), null)))).isTrue();
        verify(email, never()).sendAsync(any(), any(), any());
    }

    /**
     * Gmail, Workspace (claim hd) va email ben thu ba xu ly NHU NHAU: nguon goc tai khoan moi la thu quyet dinh,
     * ten mien khong bao gio du de vao tai khoan mo ho.
     */
    @Test
    void ten_mien_email_khong_thay_doi_quy_tac_lien_ket() throws Exception {
        for (String domain : List.of("gmail.com", "congty.vn", "outlook.com")) {
            mail = "mo-ho-" + soEmail + "@" + domain;
            register("MatKhau123");
            String hd = domain.equals("congty.vn") ? domain : null;
            expectError(google(googleToken(GOOGLE, "mo-" + domain, c -> c.claim("hd", hd)), null), 409, "google_link_required");

            mail = "tin-cay-" + soEmail + "@" + domain;
            legacy(false);
            assertThat(sessionWorks(token(google(googleToken(GOOGLE, "tin-" + domain, c -> c.claim("hd", hd)), null)))).isTrue();
        }
    }

    // ===== B1.1B: khoi phuc bang Google, link luu dang bam (SR-15) =====

    @Test
    void khoi_phuc_bang_google_khong_can_mat_khau_va_thu_hoi_moi_thu_cu() throws Exception {
        String phienCu = register("KeTanCong1"); // vd ke dang ky truoc bang email nguoi khac
        User u = table.get(0);
        String link = requestReset();
        assertThat(u.getResetToken()).isNotEqualTo(link).hasSize(64).matches("[0-9a-f]+");

        MvcResult r = recover(link, googleToken("chu-that"), true);

        String moi = token(r);
        assertThat(json.readTree(body(r)).get("viaGoogle").asBoolean()).isTrue();
        assertThat(json.readTree(body(r)).get("hasPassword").asBoolean()).isFalse();
        assertThat(u.getGoogleSub()).isEqualTo("chu-that");
        assertThat(u.hasPassword()).isFalse();
        assertThat(u.getEmailVerifiedAt()).isNotNull();
        assertThat(u.getResetToken()).isNull();
        assertThat(u.getId()).isEqualTo(1L);
        assertThat(u.getRole()).isEqualTo(Role.USER);
        assertThat(sessionWorks(phienCu)).isFalse();
        assertThat(login("KeTanCong1").getResponse().getStatus()).isEqualTo(401);
        verify(push).deleteByUserId(u.getId());
        assertThat(sessionWorks(moi)).isTrue();
        // Lan sau: Google vao thang, khong hoi mat khau
        assertThat(sessionWorks(token(google(googleToken("chu-that"), null)))).isTrue();
        // Link da dung: khong dung lai duoc, ca de dat mat khau
        assertThat(reset(link, "MatKhau999")).isEqualTo(400);
        expectError(recover(link, googleToken("chu-that"), true), 400, "token_invalid");
    }

    @Test
    void chi_link_hoac_chi_google_thi_khong_du() throws Exception {
        register("MatKhau123");
        User u = table.get(0);
        String link = requestReset();

        expectError(recover(link, googleToken("s1"), null), 400, "recovery_consent_required");
        expectError(recover(link, googleToken("s1"), false), 400, "recovery_consent_required");
        assertThat(recover(link, "token-google-gia", true).getResponse().getStatus()).isEqualTo(401);
        assertThat(recover(link, googleToken(GOOGLE, "s1", c -> c.claim("email_verified", false)), true)
                .getResponse().getStatus()).isEqualTo(401);
        expectError(recover(link, googleToken(GOOGLE, "s1", c -> c.claim("email", "nguoi-khac@gmail.com")), true),
                403, "google_email_mismatch");
        expectError(recover(null, googleToken("s1"), true), 400, "token_invalid");
        expectError(recover("khong-phai-link", googleToken("s1"), true), 400, "token_invalid");
        expectError(recover(u.getResetToken(), googleToken("s1"), true), 400, "token_invalid"); // ban bam khong dung thay link

        // Khong buoc nao o tren lam thay doi tai khoan; link van dung duoc
        assertThat(u.getGoogleSub()).isNull();
        assertThat(login("MatKhau123").getResponse().getStatus()).isEqualTo(200);
        assertThat(token(recover(link, googleToken("s1"), true))).isNotBlank();
    }

    @Test
    void link_het_han_admin_tai_khoan_khoa_va_ma_google_xung_dot_bi_tu_choi() throws Exception {
        register("MatKhau123");
        User u = table.get(0);
        String link = requestReset();
        u.setResetTokenExpiry(Instant.now().minusSeconds(1));
        expectError(recover(link, googleToken("s1"), true), 400, "token_expired");

        link = requestReset();
        u.setRole(Role.ADMIN);
        expectError(recover(link, googleToken("s1"), true), 403, "google_recovery_unavailable");
        assertThat(reset(link, "AdminMoi123")).isEqualTo(204); // admin van dat mat khau moi duoc
        u.setRole(Role.USER);

        link = requestReset();
        u.setEnabled(false);
        expectError(recover(link, googleToken("s1"), true), 403, "account_disabled");
        u.setEnabled(true);

        // Ma Google nay da thuoc tai khoan khac
        String nanNhan = mail;
        mail = "da-lien-ket" + soEmail + "@gmail.com";
        google(googleToken("s-khac"), null);
        mail = nanNhan;
        expectError(recover(link, googleToken(GOOGLE, "s-khac", c -> c.claim("email", nanNhan)), true), 409, "google_account_mismatch");
        // Tai khoan da gan ma Google KHAC
        ReflectionTestUtils.setField(u, "googleSub", "s-cu");
        expectError(recover(link, googleToken("s-moi"), true), 409, "google_account_mismatch");

        assertThat(u.getGoogleSub()).isEqualTo("s-cu");
        assertThat(login("AdminMoi123").getResponse().getStatus()).isEqualTo(200);
        verify(push, org.mockito.Mockito.times(1)).deleteByUserId(any()); // chi lan dat mat khau that cua admin
    }

    @Test
    void lien_ket_bang_mat_khau_van_giu_mat_khau_va_dat_lai_mat_khau_van_chay() throws Exception {
        register("MatKhau123");
        assertThat(token(google(googleToken("s1"), "MatKhau123"))).isNotBlank();
        assertThat(login("MatKhau123").getResponse().getStatus()).isEqualTo(200);
        assertThat(reset(requestReset(), "MatKhau456")).isEqualTo(204);
        assertThat(login("MatKhau456").getResponse().getStatus()).isEqualTo(200);
        assertThat(sessionWorks(token(google(googleToken("s1"), null)))).isTrue();
    }

    @Test
    void link_cu_luu_dang_tho_truoc_ban_nay_khong_con_dung_duoc() throws Exception {
        register("MatKhau123");
        User u = table.get(0);
        u.setResetToken("8f14e45f-ceea-467a-9575-1c2b3d4e5f60"); // dang luu cua ban truoc
        u.setResetTokenExpiry(Instant.now().plusSeconds(600));

        assertThat(reset("8f14e45f-ceea-467a-9575-1c2b3d4e5f60", "MatKhau456")).isEqualTo(400);
        expectError(recover("8f14e45f-ceea-467a-9575-1c2b3d4e5f60", googleToken("s1"), true), 400, "token_invalid");
        assertThat(login("MatKhau123").getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void email_trung_admin_khong_cho_ai_quyen_admin() throws Exception {
        register("MatKhauAdmin");
        table.get(0).setRole(Role.ADMIN);

        MvcResult r = google(googleToken("ke-la"), null);

        expectError(r, 409, "google_link_required");
        assertThat(body(r)).doesNotContain("ADMIN");
    }

    // ===== Khoi phuc va doi mat khau =====

    @Test
    void link_dat_lai_chi_dung_mot_lan_va_het_han_thi_vo_gia_tri() throws Exception {
        register("MatKhau123");
        String link = requestReset();
        assertThat(reset(link, "MatKhau456")).isEqualTo(204);
        assertThat(reset(link, "MatKhau789")).isEqualTo(400);
        assertThat(login("MatKhau456").getResponse().getStatus()).isEqualTo(200);

        String hetHan = requestReset();
        table.get(0).setResetTokenExpiry(Instant.now().minusSeconds(1));
        assertThat(reset(hetHan, "MatKhau789")).isEqualTo(400);

        // Khong co token thi khong bao gio duoc tim theo null (moi tai khoan binh thuong deu co resetToken = null)
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"newPassword\":\"MatKhau789\"}")).andReturn();
        verify(users, never()).findByResetToken(null);
    }

    @Test
    void doi_mat_khau_go_moi_thiet_bi_nhan_thong_bao_va_link_dat_lai_dang_treo() throws Exception {
        String token = register("MatKhau123");
        String link = requestReset();

        MvcResult r = mvc.perform(post("/api/auth/change-password").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"MatKhau123\",\"newPassword\":\"MatKhau456\"}")).andReturn();

        assertThat(sessionWorks(token)).isFalse();
        assertThat(sessionWorks(token(r))).isTrue();
        assertThat(reset(link, "MatKhau789")).isEqualTo(400);
        verify(push).deleteByUserId(table.get(0).getId());
        // Doi mat khau khong chung minh giu hop thu
        assertThat(table.get(0).getEmailVerifiedAt()).isNull();
    }

    // ===== Dua nhau =====

    @Test
    void request_khac_vua_tao_xong_tai_khoan_thi_doc_lai_thay_vi_loi_500() throws Exception {
        doAnswer(i -> {
            // Request kia luu truoc mot nhip, roi rang buoc duy nhat cua database chan request nay
            insertOrUpdate(User.fromGoogle(mail, "hash", "s1"));
            throw new DataIntegrityViolationException("duy nhat");
        }).when(users).save(any());

        assertThat(sessionWorks(token(google(googleToken("s1"), null)))).isTrue();
        assertThat(table).hasSize(1);
    }

    @Test
    void nguoi_khac_dang_ky_mat_khau_chen_ngang_thi_van_khong_tu_vao() throws Exception {
        doAnswer(i -> {
            insertOrUpdate(new User(mail, encoder.encode("KeChenNgang1")));
            throw new DataIntegrityViolationException("duy nhat");
        }).when(users).save(any());

        expectError(google(googleToken("s1"), null), 409, "google_link_required");
    }

    @Test
    void dang_ky_thua_cuoc_dua_thi_409_thay_vi_500() throws Exception {
        // Ma dung, nhung Google vua tao tai khoan cung email giua chung -> rang buoc UNIQUE -> 409, khong co token
        com.hoangthong.footballtracker.entity.PendingRegistration row =
                new com.hoangthong.footballtracker.entity.PendingRegistration(mail);
        row.issue(registration.codeHash(mail, "123456"), Instant.now(), Instant.now().plusSeconds(600));
        when(pendingRegistrations.lockByEmail(mail)).thenReturn(Optional.of(row));
        doThrow(new DataIntegrityViolationException("duy nhat")).when(users).saveAndFlush(any());

        MvcResult r = send("/api/auth/register/verify", Map.of("email", mail, "code", "123456", "password", "MatKhau123"));

        expectError(r, 409, "email_exists");
        assertThat(r.getResponse().getContentAsString()).doesNotContain("token");
    }

    // ===== Tien ich =====

    private Optional<User> find(Predicate<User> p) {
        return table.stream().filter(p).findFirst();
    }

    private User insertOrUpdate(User u) {
        if (u.getId() == null) {
            ReflectionTestUtils.setField(u, "id", (long) table.size() + 1);
            table.add(u);
        }
        return u;
    }

    private User legacy(Boolean hasPassword) {
        User u = new User(mail, encoder.encode("chuoi-ngau-nhien-chu-nhan-khong-biet"));
        if (hasPassword != null) u.setHasPassword(hasPassword);
        return insertOrUpdate(u);
    }

    private static KeyPair rsa() {
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
            g.initialize(2048);
            return g.generateKeyPair();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private String googleToken(String sub) throws Exception {
        return googleToken(GOOGLE, sub, c -> { });
    }

    private String googleToken(KeyPair key, String sub, Consumer<JWTClaimsSet.Builder> sua) throws Exception {
        JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder()
                .issuer("https://accounts.google.com").audience(CLIENT_ID).subject(sub)
                .claim("email", mail).claim("email_verified", true)
                .issueTime(new Date()).expirationTime(new Date(System.currentTimeMillis() + 600_000));
        sua.accept(claims);
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.RS256), claims.build());
        jwt.sign(new RSASSASigner(key.getPrivate()));
        return jwt.serialize();
    }

    /** Moi nguoi dung mot IP rieng de gioi han theo IP cua test nay khong anh huong test khac. */
    private MvcResult send(String path, Map<String, String> body) throws Exception {
        return mvc.perform(post(path).header("X-Forwarded-For", mail)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))).andReturn();
    }

    private MvcResult google(String credential, String password) throws Exception {
        Map<String, String> body = new HashMap<>(Map.of("credential", credential));
        if (password != null) body.put("password", password);
        return send("/api/auth/google", body);
    }

    /** Tai khoan mat khau co san (tao thang trong bang: duong /register cu da dong tu B1.1C). */
    private String register(String password) throws Exception {
        insertOrUpdate(new User(mail, encoder.encode(password)));
        return token(login(password));
    }

    private MvcResult login(String password) throws Exception {
        return send("/api/auth/login", Map.of("email", mail, "password", password));
    }

    /** Link that nam trong email (database chi con ban bam). */
    private String requestReset() throws Exception {
        org.mockito.Mockito.clearInvocations(email);
        send("/api/auth/forgot-password", Map.of("email", mail));
        org.mockito.ArgumentCaptor<String> body = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(email).sendAsync(org.mockito.ArgumentMatchers.eq(mail), any(), body.capture());
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("token=([A-Za-z0-9_-]+)").matcher(body.getValue());
        assertThat(m.find()).isTrue();
        return m.group(1);
    }

    private MvcResult recover(String token, String credential, Object confirm) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("token", token);
        body.put("credential", credential);
        if (confirm != null) body.put("confirm", confirm);
        return mvc.perform(post("/api/auth/recover-with-google").header("X-Forwarded-For", mail)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))).andReturn();
    }

    private int reset(String token, String password) throws Exception {
        return send("/api/auth/reset-password", Map.of("token", token, "newPassword", password)).getResponse().getStatus();
    }

    private void resetByEmail(String password, int expected) throws Exception {
        assertThat(reset(requestReset(), password)).isEqualTo(expected);
    }

    private boolean sessionWorks(String token) throws Exception {
        return mvc.perform(get("/api/auth/cover").header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getStatus() == 200;
    }

    private static String body(MvcResult r) throws Exception {
        return r.getResponse().getContentAsString();
    }

    private String token(MvcResult r) throws Exception {
        assertThat(r.getResponse().getStatus()).as(body(r)).isEqualTo(200);
        return json.readTree(body(r)).get("token").asText();
    }

    private void expectError(MvcResult r, int status, String code) throws Exception {
        assertThat(r.getResponse().getStatus()).as(body(r)).isEqualTo(status);
        assertThat(json.readTree(body(r)).get("message").asText()).isEqualTo(code);
    }
}
