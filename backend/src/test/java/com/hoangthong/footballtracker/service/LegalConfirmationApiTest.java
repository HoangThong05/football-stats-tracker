package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.config.SecurityConfig;
import com.hoangthong.footballtracker.config.WebCorsConfig;
import com.hoangthong.footballtracker.controller.AuthController;
import com.hoangthong.footballtracker.entity.LegalConfirmation.Kind;
import com.hoangthong.footballtracker.entity.PendingRegistration;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.LegalConfirmationRepository;
import com.hoangthong.footballtracker.repository.PendingRegistrationRepository;
import com.hoangthong.footballtracker.repository.PushSubscriptionRepository;
import com.hoangthong.footballtracker.repository.RegistrationOtpSendRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Predicate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** Tinh nang BAT (Dieu khoan 1.0, Chinh sach 1.1). Di qua HTTP that; bang la gia lap. Giao dich: kiem tren PostgreSQL rieng. */
@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, WebCorsConfig.class, JwtAuthFilter.class, JwtService.class, AuthService.class,
        RateLimiterService.class, RegistrationService.class, LegalService.class, LegalConfirmationApiTest.Config.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-key-phai-dai-toi-thieu-32-ky-tu!!",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origin=http://localhost:5173",
        "app.legal.terms-version=1.0",
        "app.legal.privacy-version=1.1"
})
class LegalConfirmationApiTest {

    private static int so;

    /** Token Google gia lap: "sub|email" (chu ky that da duoc kiem o GoogleAccountLinkingTest). */
    @TestConfiguration
    static class Config {
        @Bean
        GoogleAuthService googleAuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt, LegalService legal) {
            return new GoogleAuthService(users, encoder, jwt, legal, "app", token -> Jwt.withTokenValue(token)
                    .header("alg", "RS256").issuer("https://accounts.google.com").audience(List.of("app"))
                    .subject(token.split("\\|")[0]).claim("email", token.split("\\|")[1]).claim("email_verified", true).build());
        }
    }

    record Row(long userId, String kind, String version, Instant at, String source) {
    }

    @Autowired
    private MockMvc mvc;
    @Autowired
    private ObjectMapper json;
    @Autowired
    private PasswordEncoder encoder;
    @Autowired
    private JwtService jwt;
    @Autowired
    private RegistrationService registration;

    @MockBean
    private UserRepository users;
    @MockBean
    private LegalConfirmationRepository confirmations;
    @MockBean
    private PendingRegistrationRepository pending;
    @MockBean
    private RegistrationOtpSendRepository sends;
    @MockBean
    private PushSubscriptionRepository push;
    @MockBean
    private EmailService email;
    @MockBean
    private MaintenanceService maintenance;

    private final List<User> table = new ArrayList<>();
    private final List<Row> rows = new ArrayList<>();
    private final Map<String, PendingRegistration> waiting = new HashMap<>();
    private String mail;

    @BeforeEach
    void bangTrongBoNho() {
        mail = "nguoi" + (++so) + "@legal.test";
        when(users.findByEmail(any())).thenAnswer(i -> find(u -> u.getEmail().equals(i.getArgument(0))));
        when(users.existsByEmail(any())).thenAnswer(i -> find(u -> u.getEmail().equals(i.getArgument(0))).isPresent());
        when(users.findByGoogleSub(any())).thenAnswer(i -> find(u -> Objects.equals(u.getGoogleSub(), i.getArgument(0))));
        when(users.save(any())).thenAnswer(i -> insert(i.getArgument(0)));
        when(users.saveAndFlush(any())).thenAnswer(i -> insert(i.getArgument(0)));
        when(users.linkGoogle(anyLong(), anyString(), anyString(), any())).thenAnswer(i -> {
            ReflectionTestUtils.setField(find(u -> u.getId().equals(i.getArgument(0))).orElseThrow(), "googleSub", i.getArgument(1));
            return 1;
        });
        when(pending.lockByEmail(any())).thenAnswer(i -> Optional.ofNullable(waiting.get((String) i.getArgument(0))));
        when(pending.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        when(confirmations.findByEmail(any())).thenAnswer(i -> {
            Long id = find(u -> u.getEmail().equals(i.getArgument(0))).map(User::getId).orElse(-1L);
            return rows.stream().filter(r -> r.userId() == id).map(r -> new LegalConfirmationRepository.KindVersion() {
                public Kind getKind() {
                    return Kind.valueOf(r.kind());
                }

                public String getVersion() {
                    return r.version();
                }
            }).toList();
        });
        when(confirmations.insertIfAbsent(anyLong(), any(), any(), any(), any())).thenAnswer(i -> {
            Row r = new Row(i.getArgument(0), i.getArgument(1), i.getArgument(2), i.getArgument(3), i.getArgument(4));
            if (rows.stream().anyMatch(x -> x.userId() == r.userId() && x.kind().equals(r.kind()) && x.version().equals(r.version()))) return 0;
            rows.add(r);
            return 1;
        });
    }

    private Optional<User> find(Predicate<User> p) {
        return table.stream().filter(p).findFirst();
    }

    private User insert(User u) {
        if (u.getId() == null) {
            ReflectionTestUtils.setField(u, "id", (long) (100 + table.size()));
            table.add(u);
        }
        return u;
    }

    private User existing() {
        return insert(new User(mail, encoder.encode("MatKhau123")));
    }

    private record Res(int status, JsonNode body) {
        String code() {
            return body.path("message").asText();
        }
    }

    private Res send(MockHttpServletRequestBuilder req, String token) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        var r = mvc.perform(req).andReturn().getResponse();
        String b = r.getContentAsString();
        return new Res(r.getStatus(), json.readTree(b.isEmpty() ? "{}" : b));
    }

    private Res post(String path, Object body, String token) throws Exception {
        return send(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/auth" + path)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)), token);
    }

    private String tokenOf(User u) {
        return jwt.generateToken(u.getId(), u.getEmail(), u.getRole().name(), u.getTokenVersion());
    }

    private static Map<String, Object> legal(Object terms, Object privacy, Object age) {
        return new HashMap<>(Map.of("termsVersion", "1.0", "privacyVersion", "1.1",
                "acceptTerms", terms, "acknowledgePrivacy", privacy, "confirmAge", age));
    }

    private static final Map<String, Object> DU = Map.copyOf(legal(true, true, true));

    /** Cac bo xac nhan thieu / sai kieu / sai phien ban -> ma loi mong doi. */
    private static Map<Map<String, Object>, String> xau() {
        Map<Map<String, Object>, String> m = new HashMap<>();
        m.put(Map.of(), "legal_confirmation_required");
        m.put(legal(false, true, true), "legal_confirmation_required");
        m.put(legal(true, false, true), "legal_confirmation_required");
        m.put(legal(true, true, false), "legal_confirmation_required");
        m.put(legal("true", true, true), "legal_confirmation_required");
        m.put(legal(true, true, 1), "legal_confirmation_required");
        for (String k : List.of("termsVersion", "privacyVersion")) {
            Map<String, Object> cu = legal(true, true, true);
            cu.put(k, "0.2");
            m.put(cu, "legal_version_mismatch");
            Map<String, Object> thieu = legal(true, true, true);
            thieu.remove(k);
            m.put(thieu, "legal_version_mismatch");
        }
        return m;
    }

    private void waitForCode() {
        PendingRegistration row = new PendingRegistration(mail);
        row.issue(registration.codeHash(mail, "123456"), Instant.now(), Instant.now().plusSeconds(600));
        waiting.put(mail, row);
    }

    // ===== Dang ky bang email =====

    @Test
    void email_thieu_xac_nhan_thi_khong_tao_tai_khoan_va_khong_ton_luot_nhap_ma() throws Exception {
        waitForCode();
        Map<String, Object> body = new HashMap<>(Map.of("email", mail, "code", "123456", "password", "MatKhau123"));
        assertThat(post("/register/verify", body, null).code()).isEqualTo("legal_confirmation_required");
        for (var e : xau().entrySet()) {
            body.put("legal", e.getKey());
            Res r = post("/register/verify", body, null);
            assertThat(r.code()).as("%s", e.getKey()).isEqualTo(e.getValue());
            assertThat(r.status()).isEqualTo(e.getValue().equals("legal_version_mismatch") ? 409 : 400);
        }
        assertThat(table).isEmpty();
        assertThat(rows).isEmpty();
        assertThat(waiting.get(mail).getAttempts()).isZero();

        body.put("legal", DU);
        assertThat(post("/register/verify", body, null).status()).isEqualTo(200);
        assertThat(rows).extracting(Row::kind, Row::version, Row::source).containsExactlyInAnyOrder(
                org.assertj.core.groups.Tuple.tuple("TERMS_ACCEPTED", "1.0", "REGISTER_EMAIL"),
                org.assertj.core.groups.Tuple.tuple("PRIVACY_NOTICE_ACKNOWLEDGED", "1.1", "REGISTER_EMAIL"),
                org.assertj.core.groups.Tuple.tuple("AGE_18_DECLARED", "1.0", "REGISTER_EMAIL"));
        assertThat(rows).allSatisfy(r -> assertThat(r.at()).isBetween(Instant.now().minusSeconds(30), Instant.now()));
    }

    @Test
    void xin_ma_khong_doi_xac_nhan_nen_van_khong_lo_email_da_co_tai_khoan() throws Exception {
        assertThat(post("/register/start", Map.of("email", mail), null).status()).isEqualTo(202);
    }

    // ===== Google =====

    @Test
    void google_moi_phai_xac_nhan_truoc_khi_tao_tai_khoan() throws Exception {
        String credential = "sub-" + so + "|" + mail;
        Res hoi = post("/google", Map.of("credential", credential), null);
        assertThat(hoi.status()).isEqualTo(409);
        assertThat(hoi.code()).isEqualTo("google_signup_confirmation_required");
        for (var e : xau().entrySet()) {
            assertThat(post("/google", Map.of("credential", credential, "legal", e.getKey()), null).code())
                    .as("%s", e.getKey()).isEqualTo(e.getValue());
        }
        assertThat(table).isEmpty();
        assertThat(rows).isEmpty();

        assertThat(post("/google", Map.of("credential", credential, "legal", DU), null).status()).isEqualTo(200);
        assertThat(table).hasSize(1);
        assertThat(rows).hasSize(3).allSatisfy(r -> assertThat(r.source()).isEqualTo("REGISTER_GOOGLE"));
        // Lan sau vao thang, khong hoi lai
        assertThat(post("/google", Map.of("credential", credential), null).status()).isEqualTo(200);
        assertThat(rows).hasSize(3);
    }

    @Test
    void lien_ket_google_va_dang_nhap_giu_nguyen_khong_tu_ghi_xac_nhan() throws Exception {
        existing();
        String credential = "sub-" + so + "|" + mail;
        assertThat(post("/login", Map.of("email", mail, "password", "MatKhau123"), null).status()).isEqualTo(200);
        assertThat(post("/google", Map.of("credential", credential), null).code()).isEqualTo("google_link_required");
        // Gui kem xac nhan cung khong thay duoc buoc chung minh chu tai khoan, va khong duoc ghi cho tai khoan cu
        assertThat(post("/google", Map.of("credential", credential, "legal", DU), null).code()).isEqualTo("google_link_required");
        assertThat(post("/google", Map.of("credential", credential, "password", "MatKhau123"), null).status()).isEqualTo(200);
        assertThat(rows).isEmpty();
    }

    // ===== Tai khoan da co =====

    @Test
    void tai_khoan_cu_con_thieu_ca_ba_xac_nhan_mot_lan_va_goi_lai_khong_doi_moc_gio() throws Exception {
        String token = tokenOf(existing());
        assertThat(send(get("/api/auth/legal"), token).body().get("outstanding")).hasSize(3);
        // Moi loai mot truong hop: endpoint nay gioi han 10 lan / 15 phut (du bo truong hop da kiem o hai duong dang ky)
        for (Map<String, Object> xau : List.of(legal(false, true, true), legal(true, false, true), legal(true, true, false))) {
            assertThat(post("/legal/accept", xau, token).code()).as("%s", xau).isEqualTo("legal_confirmation_required");
        }
        Map<String, Object> banNhap = legal(true, true, true);
        banNhap.put("privacyVersion", "0.2");
        assertThat(post("/legal/accept", banNhap, token).code()).isEqualTo("legal_version_mismatch");
        assertThat(rows).isEmpty();

        assertThat(post("/legal/accept", DU, token).body().get("outstanding")).isEmpty();
        List<Row> lanDau = List.copyOf(rows);
        assertThat(lanDau).hasSize(3).allSatisfy(r -> assertThat(r.source()).isEqualTo("EXISTING_ACCOUNT"));
        assertThat(post("/legal/accept", DU, token).status()).isEqualTo(200);
        assertThat(rows).isEqualTo(lanDau);
        assertThat(send(get("/api/auth/legal"), token).body().get("outstanding")).isEmpty();
    }

    @Test
    void chi_doi_chinh_sach_thi_chi_ghi_thong_bao_chinh_sach() throws Exception {
        User u = existing();
        Instant cu = Instant.now().minusSeconds(86_400);
        rows.add(new Row(u.getId(), "TERMS_ACCEPTED", "1.0", cu, "REGISTER_EMAIL"));
        rows.add(new Row(u.getId(), "PRIVACY_NOTICE_ACKNOWLEDGED", "1.0", cu, "REGISTER_EMAIL"));
        rows.add(new Row(u.getId(), "AGE_18_DECLARED", "1.0", cu, "REGISTER_EMAIL"));
        String token = tokenOf(u);
        assertThat(send(get("/api/auth/legal"), token).body().get("outstanding").toString())
                .isEqualTo("[\"PRIVACY_NOTICE_ACKNOWLEDGED\"]");

        assertThat(post("/legal/accept", legal(false, true, false), token).status()).isEqualTo(200);
        assertThat(rows).hasSize(4);
        assertThat(rows.get(3)).satisfies(r -> {
            assertThat(r.kind()).isEqualTo("PRIVACY_NOTICE_ACKNOWLEDGED");
            assertThat(r.version()).isEqualTo("1.1");
        });
    }

    @Test
    void doi_dieu_khoan_thi_hoi_lai_dieu_khoan_nhung_khong_hoi_lai_tuoi() throws Exception {
        User u = existing();
        rows.add(new Row(u.getId(), "TERMS_ACCEPTED", "0.9", Instant.now(), "REGISTER_EMAIL"));
        rows.add(new Row(u.getId(), "PRIVACY_NOTICE_ACKNOWLEDGED", "1.1", Instant.now(), "REGISTER_EMAIL"));
        rows.add(new Row(u.getId(), "AGE_18_DECLARED", "0.9", Instant.now(), "REGISTER_EMAIL"));
        assertThat(send(get("/api/auth/legal"), tokenOf(u)).body().get("outstanding").toString()).isEqualTo("[\"TERMS_ACCEPTED\"]");
    }

    @Test
    void chua_xac_nhan_thi_khong_dat_duoc_ten_va_anh_nhung_go_duoc_anh_va_doi_duoc_mat_khau() throws Exception {
        String token = tokenOf(existing());
        String anh = "https://res.cloudinary.com/x/image/upload/a.png";
        assertThat(post("/display-name", Map.of("displayName", "Ten Moi"), token).code()).isEqualTo("legal_confirmation_required");
        assertThat(post("/avatar", Map.of("avatarUrl", anh), token).code()).isEqualTo("legal_confirmation_required");
        assertThat(post("/cover", Map.of("coverUrl", anh), token).code()).isEqualTo("legal_confirmation_required");
        assertThat(post("/avatar", Map.of("avatarUrl", ""), token).status()).isEqualTo(200);
        assertThat(post("/cover", Map.of("coverUrl", ""), token).status()).isEqualTo(200);
        assertThat(post("/change-password", Map.of("currentPassword", "MatKhau123", "newPassword", "MatKhauMoi1"), token)
                .status()).isEqualTo(200);
    }

    @Test
    void khach_xem_duoc_phien_ban_nhung_khong_xac_nhan_duoc() throws Exception {
        JsonNode b = send(get("/api/auth/legal"), null).body();
        assertThat(b.get("required").asBoolean()).isTrue();
        assertThat(b.get("termsVersion").asText()).isEqualTo("1.0");
        assertThat(b.get("privacyVersion").asText()).isEqualTo("1.1");
        assertThat(post("/legal/accept", DU, null).status()).isIn(401, 403);
        assertThat(rows).isEmpty();
    }

    @Test
    void tinh_nang_tat_thi_khong_hoi_khong_ghi() {
        LegalService tat = new LegalService(users, confirmations, "  ", "1.1");
        assertThat(tat.status(mail)).isEqualTo(new LegalService.Status(false, null, null, java.util.Set.of()));
        assertThat(tat.isSatisfied(mail)).isTrue();
        tat.requireComplete(null);
        tat.recordNew(existing(), com.hoangthong.footballtracker.entity.LegalConfirmation.Source.REGISTER_EMAIL);
        assertThat(tat.accept(mail, null).required()).isFalse();
        assertThat(rows).isEmpty();
    }
}
