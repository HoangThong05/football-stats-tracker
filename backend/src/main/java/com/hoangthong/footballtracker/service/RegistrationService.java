package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.AuthResponse;
import com.hoangthong.footballtracker.entity.LegalConfirmation;
import com.hoangthong.footballtracker.entity.PendingRegistration;
import com.hoangthong.footballtracker.entity.RegistrationOtpSend;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.PendingRegistrationRepository;
import com.hoangthong.footballtracker.repository.RegistrationOtpSendRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.regex.Pattern;

/**
 * Dang ky bang email co ma xac minh 6 so (B1.1C).
 *
 * start: chi nhan email, tra loi GIONG NHAU du email da co tai khoan hay chua (cung khoa, cung ghi lich su, cung dong
 * cho); chi khac la co gui thu hay khong, viec gui lam SAU khi tra loi. verify: ma dung -> tao tai khoan trong cung giao
 * dich xoa ma; JWT chi ra khoi day khi giao dich da commit.
 *
 * Thu tu khoa (tranh deadlock): start = khoa chung -> dong cho; verify = dong cho -> app_user. Google tao tai khoan KHONG
 * dung toi dong cho.
 */
@Service
public class RegistrationService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(RegistrationService.class);

    static final Duration CODE_TTL = Duration.ofMinutes(10);
    static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    static final Duration WINDOW = Duration.ofHours(24);
    static final int MAX_ATTEMPTS_PER_CODE = 5;
    static final int MAX_CODES_PER_EMAIL = 5;
    static final int MAX_CODES_GLOBAL = 100;
    /** Khoa advisory rieng cho viec phat ma (so bat ky, co dinh). */
    private static final long ISSUE_LOCK_KEY = 0x46545245474f5450L;
    private static final Pattern CODE = Pattern.compile("^\\d{6}$");
    private static final byte[] KEY_LABEL = "football-tracker/registration-otp/hmac-key/v1".getBytes(StandardCharsets.UTF_8);

    private final UserRepository users;
    private final PendingRegistrationRepository pending;
    private final RegistrationOtpSendRepository sends;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final EmailService emailService;
    private final LegalService legalService;
    private final SecretKeySpec hmacKey;
    private final SecureRandom random = new SecureRandom();

    public RegistrationService(UserRepository users, PendingRegistrationRepository pending,
                               RegistrationOtpSendRepository sends, PasswordEncoder passwordEncoder,
                               AuthService authService, EmailService emailService, LegalService legalService,
                               @Value("${app.jwt.secret}") String jwtSecret) {
        this.users = users;
        this.pending = pending;
        this.sends = sends;
        this.passwordEncoder = passwordEncoder;
        this.authService = authService;
        this.emailService = emailService;
        this.legalService = legalService;
        // Khoa rieng cho OTP, tach mien khoi khoa ky JWT: HMAC(JWT_SECRET, nhan) - khong dung thang khoa ky
        this.hmacKey = new SecretKeySpec(hmac(jwtSecret.getBytes(StandardCharsets.UTF_8), KEY_LABEL), "HmacSHA256");
    }

    /** Ket qua phat ma: code chi co khi email du dieu kien (chua co tai khoan). */
    public record Issued(String email, String code) {
    }

    @Transactional
    public Issued start(String rawEmail) {
        String email = EmailAddresses.normalize(rawEmail);
        if (!EmailAddresses.isValid(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_email");
        }
        sends.lockIssuing(ISSUE_LOCK_KEY);
        Instant now = Instant.now();
        // Don dep ngay trong luot goi - khong them tac vu dinh ky (danh thuc Neon)
        pending.deleteExpiredBefore(now.minus(Duration.ofDays(1)));
        sends.deleteOlderThan(now.minus(WINDOW.multipliedBy(2)));

        PendingRegistration row = pending.lockByEmail(email).orElse(null);
        if (row != null && now.isBefore(row.getIssuedAt().plus(RESEND_COOLDOWN))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "otp_cooldown");
        }
        if (sends.countByEmailNormAndSentAtAfter(email, now.minus(WINDOW)) >= MAX_CODES_PER_EMAIL) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited");
        }
        if (sends.countBySentAtAfter(now.minus(WINDOW)) >= MAX_CODES_GLOBAL) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "otp_unavailable");
        }
        // Tinh TRUOC khi gui: nha cung cap loi van mat mot luot, khong thanh vong thu lai vo han
        sends.save(new RegistrationOtpSend(email, now));

        String code;
        String hash;
        do {
            code = String.format("%06d", random.nextInt(1_000_000));
            hash = codeHash(email, code);
        } while (row != null && MessageDigest.isEqual(bytes(hash), bytes(row.getCodeHash())));
        if (row == null) row = new PendingRegistration(email);
        row.issue(hash, now, now.plus(CODE_TTL));
        pending.save(row);

        // Email da co tai khoan: moi buoc tren giong het, chi khong gui thu (khong bao gi tao duoc tai khoan trung)
        return new Issued(email, users.existsByEmail(email) ? null : code);
    }

    /**
     * Goi SAU khi start da commit. Gui bat dong bo; moi loi (ke ca hang doi gui thu tu choi) chi ghi log, KHONG bao gio
     * doi cau tra loi: email moi ma loi 500 con email da co 202 thi lai lo ai da dang ky.
     */
    public void deliver(Issued issued) {
        if (issued.code() == null) return;
        try {
            sendCode(issued);
        } catch (RuntimeException ex) {
            log.warn("Khong dua duoc thu ma dang ky vao hang doi cho {}: {}", EmailAddresses.mask(issued.email()),
                    ex.getClass().getSimpleName());
        }
    }

    private void sendCode(Issued issued) {
        emailService.sendAsync(issued.email(), "Mã xác minh đăng ký - Football Stats Tracker",
                "Xin chào,\n\n"
                        + "Mã xác minh để tạo tài khoản Football Stats Tracker của bạn là:\n\n"
                        + "    " + issued.code() + "\n\n"
                        + "Mã có hiệu lực trong 10 phút và chỉ dùng được một lần.\n\n"
                        + "Nếu bạn không đăng ký, hãy bỏ qua email này: sẽ không có tài khoản nào được tạo.\n\n"
                        + "Football Stats Tracker");
    }

    /**
     * Ma dung -> tao tai khoan. Lan nhap sai van duoc COMMIT (noRollbackFor) de bo dem khong bi xoa bang cach gay loi.
     * Loi trung email (DataIntegrityViolation) thi rollback toan bo: ma chua bi dung, khong co tai khoan nua voi.
     */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public AuthResponse verify(String rawEmail, String code, String password, LegalService.Submission legal) {
        String email = EmailAddresses.normalize(rawEmail);
        if (!EmailAddresses.isValid(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_email");
        }
        if (code == null || !CODE.matcher(code).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "code_invalid");
        }
        if (password == null || password.length() < AuthService.MIN_PASSWORD_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }
        // Truoc khi dung toi ma: thieu xac nhan thi khong ton luot nhap, ma van dung tiep duoc
        legalService.requireComplete(legal);
        Instant now = Instant.now();
        PendingRegistration row = pending.lockByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "code_invalid"));
        if (!now.isBefore(row.getExpiresAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "code_expired");
        }
        if (row.getAttempts() >= MAX_ATTEMPTS_PER_CODE) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "code_attempts_exceeded");
        }
        if (!MessageDigest.isEqual(bytes(codeHash(email, code)), bytes(row.getCodeHash()))) {
            row.countFailedAttempt();
            pending.saveAndFlush(row);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "code_invalid");
        }
        pending.delete(row);
        // Chi den duoc day khi nam ma trong hop thu. Google da tao tai khoan cho email nay -> khong gan mat khau vao do
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email_exists");
        }
        User user = User.fromVerifiedRegistration(email, passwordEncoder.encode(password), now);
        users.saveAndFlush(user);
        legalService.recordNew(user, LegalConfirmation.Source.REGISTER_EMAIL);
        return authService.toAuthResponse(user);
    }

    /** HMAC-SHA256 cua (do dai email | email | ma) - ma hoa khong mo ho, khoa nam o may chu. */
    String codeHash(String email, String code) {
        byte[] e = email.getBytes(StandardCharsets.UTF_8);
        byte[] msg = (e.length + ":" + email + ":" + code).getBytes(StandardCharsets.UTF_8);
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(hmacKey);
            return HexFormat.of().formatHex(mac.doFinal(msg));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static byte[] hmac(byte[] key, byte[] data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static byte[] bytes(String s) {
        return s == null ? new byte[0] : s.getBytes(StandardCharsets.US_ASCII);
    }
}
