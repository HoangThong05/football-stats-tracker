package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.AuthResponse;
import com.hoangthong.footballtracker.entity.PendingRegistration;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.PendingRegistrationRepository;
import com.hoangthong.footballtracker.repository.PushSubscriptionRepository;
import com.hoangthong.footballtracker.repository.RegistrationOtpSendRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** B1.1C: dang ky bang ma 6 so. Logic don vi; khoa, dong thoi va giao dich duoc kiem tren PostgreSQL that rieng. */
class RegistrationServiceTest {

    private static final LegalService LEGAL_TAT = new LegalService(null, null, "", "");

    private UserRepository users;
    private PendingRegistrationRepository pending;
    private RegistrationOtpSendRepository sends;
    private EmailService email;
    private RegistrationService service;
    private final Map<String, PendingRegistration> rows = new HashMap<>();

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        pending = mock(PendingRegistrationRepository.class);
        sends = mock(RegistrationOtpSendRepository.class);
        email = mock(EmailService.class);
        JwtService jwt = mock(JwtService.class);
        when(jwt.generateToken(any(), anyString(), anyString(), anyInt())).thenReturn("jwt");
        AuthService auth = new AuthService(users, new BCryptPasswordEncoder(4), jwt, email, mock(PushSubscriptionRepository.class));
        service = new RegistrationService(users, pending, sends, new BCryptPasswordEncoder(4), auth, email, LEGAL_TAT,
                "test-secret-key-phai-dai-toi-thieu-32-ky-tu!!");
        when(pending.lockByEmail(anyString())).thenAnswer(i -> Optional.ofNullable(rows.get((String) i.getArgument(0))));
        when(pending.save(any())).thenAnswer(i -> { PendingRegistration p = i.getArgument(0); rows.put(p.getEmailNorm(), p); return p; });
        when(pending.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
        when(users.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));
    }

    /** Lay ma that ra tu thu da gui. */
    private String sentCode() {
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(email, org.mockito.Mockito.atLeastOnce()).sendAsync(anyString(), anyString(), body.capture());
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\n    (\\d{6})\\n").matcher(body.getValue());
        assertThat(m.find()).isTrue();
        return m.group(1);
    }

    private String start(String raw) {
        RegistrationService.Issued issued = service.start(raw);
        service.deliver(issued);
        return issued.email();
    }

    @Test
    void email_sai_dinh_dang_thi_400_va_khong_dung_toi_db() {
        for (String xau : new String[]{"khong-co-cho-a", "a@gmail-cn", "a@b", "@gmail.com", "a b@gmail.com", "", "   ", null,
                "a@" + "x".repeat(250) + ".com"}) {
            assertThatThrownBy(() -> service.start(xau)).as("email: '%s'", xau)
                    .isInstanceOf(ResponseStatusException.class).hasMessageContaining("invalid_email");
        }
        verify(sends, never()).lockIssuing(anyLong());
    }

    @Test
    void email_duoc_chuan_hoa_ve_chu_thuong_khong_bo_dau_cham_hay_dau_cong() {
        assertThat(start("  Ten.Co.Dau+Tag@Gmail.COM ")).isEqualTo("ten.co.dau+tag@gmail.com");
        verify(email).sendAsync(eq("ten.co.dau+tag@gmail.com"), anyString(), anyString());
    }

    @Test
    void ma_6_so_chi_luu_hmac_va_khong_cap_token_o_buoc_1() {
        start("moi@example.com");
        String code = sentCode();
        PendingRegistration row = rows.get("moi@example.com");
        assertThat(code).matches("\\d{6}");
        assertThat(row.getCodeHash()).hasSize(64).doesNotContain(code);
        assertThat(row.getExpiresAt()).isAfter(Instant.now().plusSeconds(590)).isBefore(Instant.now().plusSeconds(601));
        verify(users, never()).save(any());
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void loi_dua_thu_vao_hang_doi_khong_doi_cau_tra_loi() {
        org.mockito.Mockito.doThrow(new org.springframework.core.task.TaskRejectedException("day"))
                .when(email).sendAsync(anyString(), anyString(), anyString());
        RegistrationService.Issued issued = service.start("moi@example.com");
        service.deliver(issued); // khong nem loi -> controller van tra 202 nhu email da co tai khoan
        assertThat(rows).containsKey("moi@example.com");
    }

    @Test
    void email_da_co_tai_khoan_di_cung_duong_nhung_khong_gui_thu() {
        when(users.existsByEmail("cu@example.com")).thenReturn(true);
        start("cu@example.com");
        assertThat(rows).containsKey("cu@example.com");
        verify(sends).save(any());
        verify(email, never()).sendAsync(anyString(), anyString(), anyString());
    }

    @Test
    void gui_lai_trong_60_giay_bi_chan_ca_voi_email_da_co_tai_khoan() {
        for (boolean exists : new boolean[]{false, true}) {
            String e = (exists ? "co" : "chua") + "@example.com";
            when(users.existsByEmail(e)).thenReturn(exists);
            start(e);
            assertThatThrownBy(() -> service.start(e)).hasMessageContaining("otp_cooldown");
        }
    }

    @Test
    void qua_5_ma_moi_email_hoac_100_ma_toan_he_thong_thi_chan() {
        when(sends.countByEmailNormAndSentAtAfter(eq("a@example.com"), any())).thenReturn(5L);
        assertThatThrownBy(() -> service.start("a@example.com")).hasMessageContaining("rate_limited");
        when(sends.countBySentAtAfter(any())).thenReturn(100L);
        assertThatThrownBy(() -> service.start("b@example.com")).hasMessageContaining("otp_unavailable");
        verify(sends, never()).save(any());
    }

    @Test
    void ma_sai_tang_dem_quá_5_lan_thi_khoa_ma() {
        start("moi@example.com");
        String code = sentCode();
        String sai = code.equals("000000") ? "000001" : "000000";
        for (int i = 1; i <= 5; i++) {
            assertThatThrownBy(() -> service.verify("moi@example.com", sai, "MatKhau123", null)).hasMessageContaining("code_invalid");
            assertThat(rows.get("moi@example.com").getAttempts()).isEqualTo(i);
        }
        assertThatThrownBy(() -> service.verify("moi@example.com", code, "MatKhau123", null))
                .hasMessageContaining("code_attempts_exceeded");
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void ma_dung_tao_tai_khoan_USER_da_xac_minh_co_mat_khau() {
        start("Moi@Example.com");
        AuthResponse r = service.verify(" MOI@example.com", sentCode(), "MatKhau123", null);
        ArgumentCaptor<User> u = ArgumentCaptor.forClass(User.class);
        verify(users).saveAndFlush(u.capture());
        assertThat(u.getValue().getEmail()).isEqualTo("moi@example.com");
        assertThat(u.getValue().hasPassword()).isTrue();
        assertThat(u.getValue().getEmailVerifiedAt()).isNotNull();
        assertThat(u.getValue().getRole().name()).isEqualTo("USER");
        assertThat(new BCryptPasswordEncoder().matches("MatKhau123", u.getValue().getPasswordHash())).isTrue();
        assertThat(r.token()).isEqualTo("jwt");
        verify(pending).delete(any());
    }

    @Test
    void google_da_tao_tai_khoan_thi_ma_dung_cung_khong_gan_duoc_mat_khau() {
        start("moi@example.com");
        String code = sentCode();
        when(users.existsByEmail("moi@example.com")).thenReturn(true);
        assertThatThrownBy(() -> service.verify("moi@example.com", code, "MatKhau123", null)).hasMessageContaining("email_exists");
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void ma_het_han_hoac_khong_co_hoac_sai_dinh_dang_hoac_mat_khau_ngan_bi_tu_choi() {
        assertThatThrownBy(() -> service.verify("x@example.com", "123456", "MatKhau123", null)).hasMessageContaining("code_invalid");
        for (String c : new String[]{null, "12345", "1234567", "12a456", " 123456"}) {
            assertThatThrownBy(() -> service.verify("x@example.com", c, "MatKhau123", null)).hasMessageContaining("code_invalid");
        }
        assertThatThrownBy(() -> service.verify("x@example.com", "123456", "12345", null)).hasMessageContaining("password_too_short");
        start("het@example.com");
        String code = sentCode();
        org.springframework.test.util.ReflectionTestUtils.setField(rows.get("het@example.com"), "expiresAt", Instant.now().minusSeconds(1));
        assertThatThrownBy(() -> service.verify("het@example.com", code, "MatKhau123", null)).hasMessageContaining("code_expired");
    }

    @Test
    void ma_moi_thay_ma_cu_va_khoa_hmac_khac_khoa_jwt() {
        start("moi@example.com");
        String cu = sentCode();
        org.springframework.test.util.ReflectionTestUtils.setField(rows.get("moi@example.com"), "issuedAt", Instant.now().minusSeconds(61));
        String hashCu = rows.get("moi@example.com").getCodeHash();
        org.mockito.Mockito.clearInvocations(email);
        start("moi@example.com");
        assertThat(rows.get("moi@example.com").getCodeHash()).isNotEqualTo(hashCu);
        assertThat(sentCode()).isNotEqualTo(cu);
        assertThatThrownBy(() -> service.verify("moi@example.com", cu, "MatKhau123", null)).hasMessageContaining("code_invalid");
        // Cung email + ma nhung khoa khac -> HMAC khac (khoa OTP khong phai khoa ky JWT tho)
        RegistrationService khac = new RegistrationService(users, pending, sends, new BCryptPasswordEncoder(4), null, email, LEGAL_TAT,
                "mot-khoa-khac-hoan-toan-dai-tren-32-ky-tu!!");
        assertThat(khac.codeHash("a@b.co", "000123")).isNotEqualTo(service.codeHash("a@b.co", "000123"));
        assertThat(EmailAddresses.mask("ten@gmail.com")).isEqualTo("t***@gmail.com");
    }
}
