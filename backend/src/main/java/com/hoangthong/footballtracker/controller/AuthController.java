package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.dto.AuthRequest;
import com.hoangthong.footballtracker.dto.AuthResponse;
import com.hoangthong.footballtracker.service.AuthService;
import com.hoangthong.footballtracker.service.EmailAddresses;
import com.hoangthong.footballtracker.service.GoogleAuthService;
import com.hoangthong.footballtracker.service.RegistrationService;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.service.LegalService;
import com.hoangthong.footballtracker.service.RateLimiterService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;

/**
 * Dang ky / dang nhap, tra ve JWT. Gan token nay vao header
 * "Authorization: Bearer <token>" cho cac API can dang nhap (VD /api/favorites).
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    /*
     * Chan theo CA email LAN dia chi IP.
     * - Theo email: khong cho doi thu vao mot hop thu cu the.
     * - Theo IP: khong cho doi qua nhieu email khac nhau de dot han muc Brevo.
     * Thieu mot trong hai la con duong vong.
     */
    private static final Duration HOUR = Duration.ofHours(1);
    private static final Duration QUARTER_HOUR = Duration.ofMinutes(15);
    private static final int FORGOT_PER_EMAIL = 3;
    private static final int FORGOT_PER_IP = 10;
    private static final int LOGIN_PER_EMAIL = 10;
    private static final int LOGIN_PER_IP = 30;
    private static final int REGISTER_PER_IP = 5;
    private static final int REGISTER_VERIFY_PER_IP = 30;
    private static final int RESET_PER_IP = 20;
    private static final int CHANGE_PER_EMAIL = 10;
    private static final int CHANGE_PER_IP = 20;

    private final AuthService authService;
    private final GoogleAuthService googleAuthService;
    private final RateLimiterService rateLimiter;
    private final RegistrationService registrationService;
    private final LegalService legalService;

    @Value("${app.cors.allowed-origin:http://localhost:5173}")
    private String frontendUrl;

    public AuthController(AuthService authService, GoogleAuthService googleAuthService,
                          RateLimiterService rateLimiter, RegistrationService registrationService,
                          LegalService legalService) {
        this.authService = authService;
        this.googleAuthService = googleAuthService;
        this.rateLimiter = rateLimiter;
        this.registrationService = registrationService;
        this.legalService = legalService;
    }

    private void limit(String key, int max, Duration window) {
        if (!rateLimiter.tryConsume(key, max, window)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited");
        }
    }

    /**
     * Dia chi IP that cua nguoi goi.
     *
     * Tren Render moi request deu di qua proxy nen getRemoteAddr() luon tra ve IP cua
     * proxy - dem theo do thi ca the gioi chung mot bo dem. Phai doc X-Forwarded-For.
     * Lay phan tu CUOI: client tu bia header nay duoc, nhung proxy noi them IP that
     * ma no nhin thay vao cuoi chuoi, nen phan cuoi la phan khong gia duoc.
     */
    private static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            return parts[parts.length - 1].trim();
        }
        return request.getRemoteAddr();
    }

    /** Gop email ve mot dang de "A@Gmail.com " va "a@gmail.com" khong thanh hai bo dem. */
    private static String normalize(String email) {
        return EmailAddresses.normalize(email);
    }

    /**
     * Duong dang ky cu (cap JWT ngay, khong xac minh hop thu) da DONG (B1.1C). Giao dien cu con trong bo nho dem gap
     * loi nay thay vi tao duoc tai khoan chua xac minh.
     */
    @PostMapping("/register")
    public void register() {
        throw new ResponseStatusException(HttpStatus.GONE, "registration_requires_verification");
    }

    /**
     * Buoc 1: chi nhan email. Tra loi giong nhau du email da co tai khoan hay chua; ma chi duoc gui toi email chua co
     * tai khoan, va gui SAU khi giao dich da commit.
     */
    @PostMapping("/register/start")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public java.util.Map<String, Object> registerStart(@RequestBody java.util.Map<String, String> body,
                                                       HttpServletRequest http) {
        limit("register:ip:" + clientIp(http), REGISTER_PER_IP, HOUR);
        RegistrationService.Issued issued = registrationService.start(body.get("email"));
        registrationService.deliver(issued);
        return java.util.Map.of("expiresInSeconds", 600, "resendInSeconds", 60);
    }

    /** Gia tri chuoi trong body; khong phai chuoi (hay thieu) thi null. */
    private static String text(java.util.Map<String, Object> body, String key) {
        return body.get(key) instanceof String s ? s : null;
    }

    /** Buoc 2: email + ma + mat khau + { "legal": {...} } (xem LegalService.Submission). JWT chi tra ve sau khi tai khoan da duoc tao va commit. */
    @PostMapping("/register/verify")
    public AuthResponse registerVerify(@RequestBody java.util.Map<String, Object> body, HttpServletRequest http) {
        limit("register-verify:ip:" + clientIp(http), REGISTER_VERIFY_PER_IP, QUARTER_HOUR);
        try {
            return registrationService.verify(text(body, "email"), text(body, "code"), text(body, "password"),
                    LegalService.Submission.from(body.get("legal")));
        } catch (org.springframework.dao.DataIntegrityViolationException race) {
            // Tai khoan cung email (vd Google) vua duoc tao giua chung: giao dich da rollback, khong gi bi doi
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email_exists");
        }
    }

    @PostMapping("/login")
    public AuthResponse login(@RequestBody AuthRequest request, HttpServletRequest http) {
        limit("login:ip:" + clientIp(http), LOGIN_PER_IP, QUARTER_HOUR);
        limit("login:email:" + normalize(request.email()), LOGIN_PER_EMAIL, QUARTER_HOUR);
        return authService.login(request);
    }

    /**
     * Dang nhap bang Google. Body: { "credential": "<ID token tu Google>", "password": "..." }.
     * Tra ve dung kieu AuthResponse nhu /login, nen frontend xu ly y het nhau.
     *
     * password chi can khi email da co tai khoan mat khau chua lien ket (409 google_link_required). Day la mot cho thu
     * mat khau nua, nen dung CHUNG bo dem voi /login - khong mo them luot doan.
     *
     * legal chi can khi email CHUA co tai khoan (409 google_signup_confirmation_required, chua tao gi).
     */
    @PostMapping("/google")
    public AuthResponse loginWithGoogle(@RequestBody java.util.Map<String, Object> body, HttpServletRequest http) {
        GoogleAuthService.Identity identity = googleAuthService.verify(text(body, "credential"));
        String password = text(body, "password");
        if (password != null) {
            limit("login:ip:" + clientIp(http), LOGIN_PER_IP, QUARTER_HOUR);
            limit("login:email:" + normalize(identity.email()), LOGIN_PER_EMAIL, QUARTER_HOUR);
        }
        return googleAuthService.login(identity, password, LegalService.Submission.from(body.get("legal")));
    }

    /**
     * Frontend hoi truoc xem may chu co bat dang nhap Google khong, de con quyet dinh
     * co hien nut hay khong - thay vi hien nut roi bam vao moi bao loi.
     */
    @GetMapping("/google/enabled")
    public java.util.Map<String, Object> googleEnabled() {
        boolean enabled = googleAuthService.isEnabled();
        return java.util.Map.of(
                "enabled", enabled,
                "clientId", enabled ? googleAuthService.getClientId() : "");
    }

    /** Can xac nhan gi, phien ban nao, va nguoi dang dang nhap con thieu gi. Tinh nang tat -> required = false. */
    @GetMapping("/legal")
    public LegalService.Status legalStatus(java.security.Principal principal) {
        return legalService.status(principal == null ? null : principal.getName());
    }

    /** Tai khoan da co xac nhan phan con thieu. Goi lai bao nhieu lan cung duoc. */
    @PostMapping("/legal/accept")
    public LegalService.Status acceptLegal(@RequestBody java.util.Map<String, Object> body,
                                           java.security.Principal principal) {
        limit("legal:email:" + normalize(principal.getName()), CHANGE_PER_EMAIL, QUARTER_HOUR);
        return legalService.accept(principal.getName(), LegalService.Submission.from(body));
    }

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotPassword(@RequestBody java.util.Map<String, String> body, HttpServletRequest http) {
        limit("forgot:ip:" + clientIp(http), FORGOT_PER_IP, HOUR);
        limit("forgot:email:" + normalize(body.get("email")), FORGOT_PER_EMAIL, HOUR);
        authService.forgotPassword(body.get("email"), frontendUrl);
    }

    /**
     * Doi mat khau khi dang dang nhap. Tra ve token MOI - token cu vua bi vo hieu,
     * frontend phai thay vao cho cu neu khong chinh nguoi vua doi cung bi dang xuat.
     */
    @PostMapping("/change-password")
    public AuthResponse changePassword(@RequestBody java.util.Map<String, String> body,
                                       org.springframework.security.core.Authentication auth,
                                       HttpServletRequest http) {
        limit("change:ip:" + clientIp(http), CHANGE_PER_IP, QUARTER_HOUR);
        limit("change:email:" + normalize(auth.getName()), CHANGE_PER_EMAIL, QUARTER_HOUR);

        // JwtAuthFilter gan quyen nay khi token duoc cap qua nut Google
        boolean viaGoogle = auth.getAuthorities().stream()
                .anyMatch(a -> JwtAuthFilter.GOOGLE_SESSION.equals(a.getAuthority()));

        return authService.changePassword(
                auth.getName(), body.get("currentPassword"), body.get("newPassword"), viaGoogle);
    }

    /** Doi ten hien thi (ten nguoi khac nhin thay o bang xep hang). */
    @PostMapping("/display-name")
    public AuthResponse setDisplayName(@RequestBody java.util.Map<String, String> body,
                                       java.security.Principal principal,
                                       HttpServletRequest http) {
        limit("name:email:" + normalize(principal.getName()), CHANGE_PER_EMAIL, QUARTER_HOUR);
        return authService.setDisplayName(principal.getName(), body.get("displayName"));
    }

    /**
     * Dat / go anh dai dien. Body: { "avatarUrl": "https://res.cloudinary.com/..." }.
     * Gui chuoi rong hoac bo trong = go anh.
     *
     * Tra ve AuthResponse day du (kem token) cho GIONG /display-name - frontend dung
     * chung mot duong xu ly ket qua cho moi thao tac sua ho so.
     */
    @PostMapping("/avatar")
    public AuthResponse setAvatar(@RequestBody java.util.Map<String, String> body,
                                  java.security.Principal principal,
                                  HttpServletRequest http) {
        limit("avatar:email:" + normalize(principal.getName()), CHANGE_PER_EMAIL, QUARTER_HOUR);
        if (body.get("avatarUrl") != null && !body.get("avatarUrl").isBlank()) legalService.requireSatisfied(principal.getName());
        return authService.setAvatar(principal.getName(), body.get("avatarUrl"));
    }

    /** Anh bia hien tai cua toi: { coverUrl, coverPos }. coverUrl null = chua dat. */
    @org.springframework.web.bind.annotation.GetMapping("/cover")
    public java.util.Map<String, Object> getCover(java.security.Principal principal) {
        return authService.getCover(principal.getName());
    }

    /**
     * Dat / go anh bia + vi tri. Body: { "coverUrl": "https://res.cloudinary.com/...",
     * "coverPos": 40 }. coverUrl rong = go anh.
     */
    @PostMapping("/cover")
    public java.util.Map<String, Object> setCover(@RequestBody java.util.Map<String, Object> body,
                                                  java.security.Principal principal) {
        limit("cover:email:" + normalize(principal.getName()), CHANGE_PER_EMAIL, QUARTER_HOUR);
        String url = body.get("coverUrl") == null ? null : String.valueOf(body.get("coverUrl"));
        if (url != null && !url.isBlank()) legalService.requireSatisfied(principal.getName());
        Integer y = body.get("coverPos") instanceof Number n ? n.intValue() : null;
        Integer x = body.get("coverX") instanceof Number n ? n.intValue() : null;
        Integer zoom = body.get("coverZoom") instanceof Number n ? n.intValue() : null;
        return authService.setCover(principal.getName(), url, x, y, zoom);
    }

    /**
     * Khoi phuc tai khoan bang Google thay vi dat mat khau moi.
     * Body: { "token": "<link khoi phuc>", "credential": "<ID token Google>", "confirm": true }.
     * confirm = nguoi dung da doc va dong y: mat khau cu bi tat, moi thiet bi bi dang xuat, thong bao day bi go.
     */
    @PostMapping("/recover-with-google")
    public AuthResponse recoverWithGoogle(@RequestBody java.util.Map<String, Object> body, HttpServletRequest http) {
        limit("reset:ip:" + clientIp(http), RESET_PER_IP, HOUR);
        if (!Boolean.TRUE.equals(body.get("confirm"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "recovery_consent_required");
        }
        Object credential = body.get("credential");
        Object token = body.get("token");
        GoogleAuthService.Identity identity = googleAuthService.verify(credential instanceof String c ? c : null);
        try {
            return authService.recoverWithGoogle(identity, token instanceof String t ? t : null);
        } catch (org.springframework.dao.DataIntegrityViolationException race) {
            // Ma Google nay vua duoc gan cho tai khoan khac; giao dich da hoan tac
            throw new ResponseStatusException(HttpStatus.CONFLICT, "google_account_mismatch");
        }
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@RequestBody java.util.Map<String, String> body, HttpServletRequest http) {
        limit("reset:ip:" + clientIp(http), RESET_PER_IP, HOUR);
        authService.resetPassword(body.get("token"), body.get("newPassword"));
    }
}