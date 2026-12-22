package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.AuthRequest;
import com.hoangthong.footballtracker.dto.AuthResponse;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.PushSubscriptionRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtService;
import com.hoangthong.footballtracker.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.UUID;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final PushSubscriptionRepository pushSubscriptions;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtService jwtService, EmailService emailService,
                       PushSubscriptionRepository pushSubscriptions) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.pushSubscriptions = pushSubscriptions;
    }

    /**
     * Dinh dang email toi thieu: co phan truoc @, co ten mien, VA ten mien phai co dau cham.
     *
     * Vi sao phai tu kiem: o <input type="email"> cua trinh duyet CHAP NHAN ten mien
     * khong co dau cham (vd "a@gmail-cn") - dung theo chuan HTML vi dia chi noi bo la
     * hop le - nen khong the tin no. Va quan trong hon: ai goi thang API thi khong co
     * o input nao chan ho ca.
     */
    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@.]+(\\.[^\\s@.]+)+$");

    private static final int MIN_PASSWORD_LENGTH = 6;
    private static final int MAX_EMAIL_LENGTH = 254;

    public AuthResponse register(AuthRequest request) {
        String email = request.email() == null ? "" : request.email().trim();
        if (email.length() > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.matcher(email).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "invalid_email");
        }
        if (request.password() == null || request.password().length() < MIN_PASSWORD_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email_exists");
        }
        User user = new User(email, passwordEncoder.encode(request.password()));
        try {
            userRepository.save(user);
        } catch (DataIntegrityViolationException race) {
            // Request khac (dang ky hoac Google) vua tao cung email giua hai buoc kiem tra va luu
            throw new ResponseStatusException(HttpStatus.CONFLICT, "email_exists");
        }
        return toAuthResponse(user);
    }

    public AuthResponse login(AuthRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials");
        }
        /*
         * Bao ro la bi khoa, khong gop chung vao "sai thong tin dang nhap".
         * Nguoi dung go dung mat khau ma cu bi bao sai thi se ngoi thu lai mai va
         * cuoi cung di dat lai mat khau - trong khi van de khong nam o mat khau.
         */
        if (!user.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "account_disabled");
        }
        return toAuthResponse(user);
    }

    /**
     * Gui link dat lai mat khau.
     *
     * KHONG bao khi email chua dang ky - cu im lang ket thuc nhu binh thuong.
     * Bao ra thi bat ky ai cung do duoc email nao da co tai khoan, chi bang cach go
     * thu tung dia chi vao o "Quen mat khau" va xem cai nao bao loi.
     */
    @Transactional
    public void forgotPassword(String email, String appUrl) {
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            log.info("Yeu cau dat lai mat khau cho email chua dang ky: {}", email);
            return;
        }

        // Moi link moi thay link cu: moi tai khoan chi co MOT link khoi phuc con hieu luc
        String token = newRecoveryToken();
        user.setResetToken(hashRecoveryToken(token));
        user.setResetTokenExpiry(Instant.now().plusSeconds(3600));
        userRepository.save(user);
        String resetLink = appUrl + "/reset-password?token=" + token;
        emailService.sendAsync(
                email,
                "Khôi phục tài khoản - Football Stats Tracker",
                "Bấm vào liên kết sau để khôi phục tài khoản (hết hạn sau 1 giờ). Bạn có thể đặt mật khẩu mới, "
                        + "hoặc tiếp tục bằng Google nếu tài khoản Google dùng đúng email này:\n\n" + resetLink +
                "\n\nNếu bạn không yêu cầu khôi phục, hãy bỏ qua email này."
        );
    }

    /**
     * Mo duoc link trong hop thu = giu hop thu do. Moi thu cu bi thu hoi trong CUNG mot giao dich.
     *
     * KHONG lien ket Google o day: khoi phuc qua email khong noi len ai la chu cua du lieu cu (SR-01).
     */
    @Transactional
    public void resetPassword(String token, String newPassword) {
        // Cung mot muc toi thieu voi luc dang ky - khong the di duong vong qua link email
        if (newPassword == null || newPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }
        User user = lockByRecoveryToken(token);
        // Nguoi dat lai mat khau thuong la vi nghi bi lo -> da moi phien cu ra ngoai
        replacePassword(user, newPassword);
        userRepository.markEmailVerified(user.getId(), Instant.now());
    }

    /**
     * Doi mat khau khi dang dang nhap. Tra ve token MOI vi token cu vua bi vo hieu.
     *
     * Tai khoan Google chua tung tu dat mat khau thi khong doi "mat khau hien tai":
     * ho khong he biet chuoi ngau nhien sinh luc tao tai khoan, hoi cung vo ich.
     * Dang o trong phien dang nhap da du chung minh danh tinh.
     */
    @Transactional
    public AuthResponse changePassword(String email, String currentPassword, String newPassword,
                                      boolean sessionViaGoogle) {
        if (newPassword == null || newPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password_too_short");
        }
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));

        /*
         * Bo qua buoc hoi mat khau cu neu phien nay dang nhap bang Google: nguoi dung
         * vua chung minh minh lam chu hop thu do voi Google, ma chu hop thu thi dang nao
         * cung dat lai duoc mat khau qua email. Hoi them chi lam kho chu khong chan duoc ai.
         */
        boolean phaiHoiMatKhauCu = user.hasPassword() && !sessionViaGoogle;
        if (phaiHoiMatKhauCu
                && (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPasswordHash()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "wrong_current_password");
        }

        // Da moi thiet bi khac ra ngoai. Ke ma phai doi mat khau vi nghi bi lo thi
        // de token cu song tiep chinh la de nguyen cai lo do.
        replacePassword(user, newPassword);

        return toAuthResponse(user);
    }

    /**
     * Khoi phuc tai khoan bang Google thay vi dat mat khau moi (B1.1B, chu du an duyet 2026-12-22).
     *
     * Can CA HAI: link khoi phuc con han (giu hop thu) va danh tinh Google da xac minh cung dung email do. Mot trong hai
     * thi khong du. Day van la khoi phuc theo hop thu - KHONG chung minh ai la chu cua du lieu cu (SR-13, SR-14).
     *
     * Trong MOT giao dich: dung link, tat mat khau cu (chuoi ngau nhien), da moi phien cu, go moi thiet bi nhan thong
     * bao, gan ma Google. Loi o bat ky buoc nao thi khong buoc nao duoc giu lai, va khong co token nao duoc tra ve.
     */
    @Transactional
    public AuthResponse recoverWithGoogle(GoogleAuthService.Identity identity, String token) {
        User user = lockByRecoveryToken(token);
        if (user.getRole() == Role.ADMIN) {
            // Tai khoan quan tri van dat mat khau moi duoc; chi duong bo mat khau nay khong mo cho admin
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "google_recovery_unavailable");
        }
        if (!user.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "account_disabled");
        }
        // Cung quy tac so email voi dang nhap: khop chinh xac. Sai tai khoan Google thi link van con, chon lai duoc
        if (!user.getEmail().equals(identity.email())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "google_email_mismatch");
        }
        boolean alreadyLinked = identity.sub().equals(user.getGoogleSub());
        if (user.getGoogleSub() != null && !alreadyLinked) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "google_account_mismatch");
        }
        if (userRepository.findByGoogleSub(identity.sub()).filter(other -> !other.getId().equals(user.getId())).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "google_account_mismatch");
        }

        replacePassword(user, newRecoveryToken()); // 43 ky tu: duoi gioi han 72 byte cua BCrypt
        user.setHasPassword(false); // chu nhan khong biet chuoi tren -> man doi mat khau khong hoi mat khau cu
        userRepository.save(user);
        Instant now = Instant.now();
        // Dieu kien trong cau UPDATE: request khac vua gan ma Google -> 0 dong -> nem loi -> ca giao dich hoan tac
        if (!alreadyLinked && userRepository.linkGoogle(user.getId(), identity.sub(), user.getPasswordHash(), now) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "google_account_mismatch");
        }
        userRepository.markEmailVerified(user.getId(), now);

        // Token chi roi khoi may chu khi giao dich da commit (proxy tra ve sau commit; loi commit -> khong co token)
        String jwt = jwtService.generateToken(user.getEmail(), user.getRole().name(), user.getTokenVersion(), true);
        return new AuthResponse(user.getId(), jwt, user.getEmail(), user.getRole().name(), false, true,
                user.displayNameOrFallback(), user.getAvatarUrl());
    }

    /**
     * Tim tai khoan theo link khoi phuc va KHOA dong do toi het giao dich: request thu hai cung link phai doi, roi thay
     * link da bi xoa. Dung chung cho dat mat khau moi va khoi phuc bang Google -> link chi dung duoc mot lan, bang mot cach.
     */
    private User lockByRecoveryToken(String token) {
        if (token == null || token.isBlank() || token.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "token_invalid");
        }
        User user = userRepository.findByResetToken(hashRecoveryToken(token))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "token_invalid"));
        if (user.getResetTokenExpiry() == null || Instant.now().isAfter(user.getResetTokenExpiry())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "token_expired");
        }
        return user;
    }

    private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();

    /** 256 bit ngau nhien, base64url (43 ky tu) - chi nam trong email, khong bao gio luu hay ghi log. */
    static String newRecoveryToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /**
     * Database chi giu SHA-256 (64 ky tu hex, cot reset_token dai 255) cua link (SR-15): doc duoc bang hay ban sao luu cung
     * khong dung duoc link. Token 256 bit ngau nhien nen khong can muoi hay ham bam cham. Link phat truoc ban nay luu dang
     * tho -> khong khop -> "link khong hop le"; khong co duong do lai dang tho.
     */
    static String hashRecoveryToken(String token) {
        try {
            byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * Thay mat khau va thu hoi moi duong vao cu: token da phat, link dat lai dang treo, va moi thiet bi dang nhan
     * thong bao day. Thieu buoc cuoi thi may cua nguoi cu van nhan ban xem truoc tin nhan rieng du da bi dang xuat.
     */
    private void replacePassword(User user, String newPassword) {
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setHasPassword(true);
        user.bumpTokenVersion();
        user.setResetToken(null);
        user.setResetTokenExpiry(null);
        userRepository.save(user);
        pushSubscriptions.deleteByUserId(user.getId());
    }

    /**
     * Doi ten hien thi. Ten nay la thu NGUOI KHAC nhin thay o bang xep hang va phong dau.
     *
     * Cam ky tu @ de khong ai dat ten trong nhu mot dia chi email cua nguoi khac.
     */
    @Transactional
    public AuthResponse setDisplayName(String email, String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (name.length() < 2 || name.length() > 30) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "display_name_length");
        }
        if (name.indexOf('@') >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "display_name_invalid");
        }
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));
        user.setDisplayName(name);
        userRepository.save(user);
        return toAuthResponse(user);
    }

    /**
     * Dat hoac go anh dai dien. Chuoi rong / null = go anh, quay ve vong tron chu cai.
     *
     * Anh da nam san tren Cloudinary roi (trinh duyet tu tai len), o day chi luu lai
     * duong dan - va chi nhan duong dan Cloudinary, xem {@link ImageUrl}.
     */
    @Transactional
    public AuthResponse setAvatar(String email, String rawUrl) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));
        user.setAvatarUrl(ImageUrl.clean(rawUrl));
        userRepository.save(user);
        return toAuthResponse(user);
    }

    /** Anh bia hien tai: { coverUrl, coverPos }. coverUrl null = chua dat. */
    public java.util.Map<String, Object> getCover(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));
        return coverMap(user);
    }

    /**
     * Dat / go anh bia + vi tri doc. url rong = go. Chi nhan duong dan Cloudinary
     * (xem {@link ImageUrl}). Tra ve { coverUrl, coverPos } sau khi luu.
     */
    @Transactional
    public java.util.Map<String, Object> setCover(String email, String rawUrl,
                                                  Integer x, Integer y, Integer zoom) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));
        user.setCoverUrl(ImageUrl.clean(rawUrl));
        // Go anh thi moi thu ve mac dinh; con lai lay gia tri gui len
        boolean has = user.getCoverUrl() != null;
        user.setCoverPos(has ? (y == null ? 50 : y) : null);
        user.setCoverX(has ? (x == null ? 50 : x) : null);
        user.setCoverZoom(has ? (zoom == null ? 100 : zoom) : null);
        userRepository.save(user);
        return coverMap(user);
    }

    private java.util.Map<String, Object> coverMap(User user) {
        java.util.Map<String, Object> m = new java.util.HashMap<>();
        m.put("coverUrl", user.getCoverUrl());
        m.put("coverPos", user.getCoverPos());
        m.put("coverX", user.getCoverX());
        m.put("coverZoom", user.getCoverZoom());
        return m;
    }

    private AuthResponse toAuthResponse(User user) {
        String role = user.getRole().name();
        String token = jwtService.generateToken(user.getEmail(), role, user.getTokenVersion());
        // id null khi doi tuong chua duoc luu (chi xay ra trong test) -> tra 0 thay vi vo loi
        return new AuthResponse(user.getId() == null ? 0 : user.getId(), token, user.getEmail(), role, user.hasPassword(), false,
                user.displayNameOrFallback(), user.getAvatarUrl());
    }
}