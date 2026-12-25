package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.AuthResponse;
import com.hoangthong.footballtracker.entity.LegalConfirmation;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Dang nhap bang tai khoan Google.
 *
 * LUONG: trinh duyet cho nguoi dung chon tai khoan Google -> Google tra ve mot ID token
 * -> frontend gui token do len day -> ta XAC MINH roi phat JWT cua chinh minh. Tu day
 * tro di moi thu giong het dang nhap thuong, frontend khong phai biet gi khac.
 *
 * PHAI xac minh o BACKEND. ID token chi la mot chuoi ky tu; ai cung co the tu bia ra roi
 * gui len. Khong kiem chu ky thi bat ky ai cung dang nhap duoc bang email cua nguoi khac.
 */
@Service
public class GoogleAuthService {

    private static final Logger log = LoggerFactory.getLogger(GoogleAuthService.class);

    /** Bo khoa cong khai cua Google - NimbusJwtDecoder tu tai ve va tu cache. */
    private static final String GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs";

    /** Google phat token voi mot trong hai dang nay, ca hai deu hop le. */
    private static final Set<String> VALID_ISSUERS =
            Set.of("https://accounts.google.com", "accounts.google.com");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LegalService legalService;
    private final String clientId;

    /**
     * Tao mot lan roi dung lai: NimbusJwtDecoder tu cache bo khoa cua Google, tao moi
     * moi lan dang nhap se lam no tai lai khoa mot cach vo ich.
     */
    private final JwtDecoder decoder;

    @Autowired
    public GoogleAuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            LegalService legalService,
            @Value("${app.google.client-id:}") String clientId) {
        this(userRepository, passwordEncoder, jwtService, legalService, clientId,
                NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWKS).build());
    }

    /** Test dua bo giai ma voi khoa rieng vao day, de van kiem chu ky va han that. */
    GoogleAuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                      LegalService legalService, String clientId, JwtDecoder decoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.legalService = legalService;
        this.clientId = clientId;
        this.decoder = decoder;
    }

    /** Chua cau hinh GOOGLE_CLIENT_ID -> tinh nang tat han, frontend an nut di. */
    public boolean isEnabled() {
        return clientId != null && !clientId.isBlank();
    }

    /**
     * Client ID de frontend khoi tao Google Identity Services.
     *
     * Day KHONG phai bi mat - moi trang web dung GIS deu nhung no thang trong HTML.
     * Cai phai giu kin la Client SECRET, va luong nay khong dung toi no.
     *
     * Tra tu backend thay vi de frontend tu cau hinh: chi phai dat o MOT noi, khong so
     * hai ben lech nhau roi ra loi "invalid audience" rat kho lan.
     */
    public String getClientId() {
        return clientId;
    }

    /** Danh tinh da duoc Google ky xac nhan. Chi {@link #verify} tao ra - khong bao gio lay tu du lieu client tu khai. */
    public record Identity(String sub, String email) {
    }

    /**
     * Kiem tra ID token do Google Identity Services tra ve o frontend.
     *
     * @throws ResponseStatusException 401 neu chu ky, han, noi phat, noi nhan, email hay ma nguoi dung khong dat
     */
    public Identity verify(String idToken) {
        if (!isEnabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "google_login_not_configured");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "missing_token");
        }

        // Buoc nay kiem CHU KY va HAN dung cua token dua tren khoa cong khai cua Google
        Jwt jwt;
        try {
            jwt = decoder.decode(idToken);
        } catch (JwtException ex) {
            log.warn("ID token Google khong hop le: {}", ex.getMessage());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_google_token");
        }

        verifyIssuer(jwt);
        verifyAudience(jwt);

        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "google_token_missing_email");
        }

        /*
         * email_verified = false nghia la Google CHUA xac nhan nguoi nay so huu hop thu do.
         * Cho qua thi ai do co the tao tai khoan Google voi email cua nguoi khac roi chiem
         * tai khoan tuong ung ben minh.
         */
        if (!Boolean.TRUE.equals(jwt.getClaim("email_verified"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "google_email_not_verified");
        }

        String sub = jwt.getSubject();
        if (sub == null || sub.isBlank() || sub.length() > 255) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_google_token");
        }
        // G3: cung chinh sach email voi dang ky va dang nhap mat khau
        return new Identity(sub, EmailAddresses.normalize(email));
    }

    /**
     * Dang nhap bang danh tinh Google da xac minh (SR-01).
     *
     * Nhan nguoi theo ma Google. Email trung voi mot tai khoan mat khau da co thi KHONG tu vao: tai khoan do co the do
     * nguoi khac dang ky truoc bang email nay. Phai xac nhan bang chinh mat khau cua tai khoan; chua xac nhan thi khong
     * phat token va khong doi gi.
     *
     * @param password mat khau cua tai khoan da co, hoac null neu nguoi dung chua duoc hoi
     * @param legal    xac nhan Dieu khoan / 18+, chi dung khi phai TAO tai khoan moi; null = nguoi dung chua duoc hoi
     */
    public AuthResponse login(Identity identity, String password, LegalService.Submission legal) {
        User user = findOrLink(identity, password, legal);

        // Khoa tai khoan phai chan CA duong Google, khong thi khoa xong van vao duoc bang nut kia
        requireEnabled(user);

        String role = user.getRole().name();
        // viaGoogle = true: phien nay chung minh danh tinh bang Google, khong phai bang
        // mat khau -> man doi mat khau se khong hoi "mat khau hien tai".
        String token = jwtService.generateToken(user.getId(), user.getEmail(), role, user.getTokenVersion(), true);
        return new AuthResponse(user.getId() == null ? 0 : user.getId(), token, user.getEmail(), role, user.hasPassword(), true,
                user.displayNameOrFallback(), user.getAvatarUrl());
    }

    private User findOrLink(Identity identity, String password, LegalService.Submission legal) {
        // Lan hai chi de xu ly dua nhau: request khac vua tao / lien ket xong thi doc lai va ap dung dung luat cu
        for (int attempt = 0; attempt < 2; attempt++) {
            User linked = userRepository.findByGoogleSub(identity.sub()).orElse(null);
            if (linked != null) {
                return linked;
            }
            User existing = userRepository.findByEmail(identity.email()).orElse(null);
            try {
                if (existing == null) {
                    return createGoogleUser(identity, legal);
                }
                requireOwnership(existing, password);
                if (userRepository.linkGoogle(existing.getId(), identity.sub(),
                        existing.getPasswordHash(), Instant.now()) == 1) {
                    log.info("Da lien ket Google cho tai khoan id={}", existing.getId());
                }
            } catch (DataIntegrityViolationException race) {
                log.info("Dang nhap Google dong thoi, doc lai tai khoan");
            }
        }
        // Lien ket xong o vong cuoi thi doc lai se thay; van khong thay = co tranh chap that, khong doan mo
        return userRepository.findByGoogleSub(identity.sub())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "google_link_required"));
    }

    /** Chi di tiep khi co bang chung tai khoan nay la cua nguoi dang cam danh tinh Google. */
    private void requireOwnership(User existing, String password) {
        if (existing.getGoogleSub() != null) {
            // Da thuoc ve mot nguoi dung Google KHAC -> khong bao gio thay the lang le
            throw new ResponseStatusException(HttpStatus.CONFLICT, "google_account_mismatch");
        }
        /*
         * hasPassword = false (gia tri ghi ro, khong phai null) chi duoc ghi o MOT noi: luc tao tai khoan sau khi Google
         * da xac minh dung email nay, va email khong doi duoc. Do la bang chung nguon goc, nen nguoi chi dung Google vao
         * tiep binh thuong. null (tai khoan cu) thi khong biet -> phai xac nhan.
         *
         * Rieng tai khoan ADMIN chua lien ket: luon phai xac nhan bang mat khau, ke ca khi co dau "tao bang Google".
         * Gan nham mot ma Google vao admin la trao quyen quan tri; chi dau nguon goc thi chua du (B1.1A).
         */
        if (existing.hasPassword() || existing.getRole() == Role.ADMIN) {
            if (password == null || password.isBlank()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "google_link_required");
            }
            if (!passwordEncoder.matches(password, existing.getPasswordHash())) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials");
            }
        }
        requireEnabled(existing);
    }

    private static void requireEnabled(User user) {
        if (!user.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "account_disabled");
        }
    }

    private void verifyIssuer(Jwt jwt) {
        String issuer = jwt.getClaimAsString("iss");
        if (!VALID_ISSUERS.contains(issuer)) {
            log.warn("ID token co issuer la {}, khong phai cua Google", issuer);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_google_token");
        }
    }

    /**
     * aud PHAI dung Client ID cua app nay.
     *
     * Thieu buoc nay thi mot token do Google phat cho MOT APP KHAC van duoc chap nhan -
     * chu ky van dung, han van con, nhung no khong danh cho minh. Ke tan cong chi can
     * dung mot app bat ky cua ho de lay token roi dang nhap vao day.
     */
    private void verifyAudience(Jwt jwt) {
        List<String> audience = jwt.getAudience();
        if (audience == null || !audience.contains(clientId)) {
            log.warn("ID token co audience {} - khong khop Client ID cua app", audience);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_google_token");
        }
    }

    /**
     * Nguoi dung Google khong co mat khau, nhung cot passwordHash lai NOT NULL.
     *
     * Dat mot chuoi ngau nhien da bam thay vi doi cot sang cho phep null: Hibernate chay
     * o che do "update" khong go bo rang buoc NOT NULL da co san tren DB that, nen doi
     * kieu cot se bien thanh loi luc chay chu khong phai luc khoi dong.
     *
     * Chuoi nay khong ai doan duoc nen dang nhap bang mat khau se khong bao gio khop.
     * Muon dat mat khau that thi dung chuc nang "Quen mat khau" nhu binh thuong.
     */
    private User createGoogleUser(Identity identity, LegalService.Submission legal) {
        if (legalService.isRequired() && legal == null) {
            // Chua tao gi: giao dien hoi xac nhan roi gui lai chinh token Google nay
            throw new ResponseStatusException(HttpStatus.CONFLICT, "google_signup_confirmation_required");
        }
        legalService.requireComplete(legal);
        User moi = User.fromGoogle(identity.email(),
                passwordEncoder.encode(UUID.randomUUID().toString()), identity.sub());
        User user = legalService.isRequired()
                ? legalService.createWithConfirmations(moi, legal, LegalConfirmation.Source.REGISTER_GOOGLE)
                : userRepository.save(moi);
        log.info("Tao tai khoan moi tu dang nhap Google: id={}", user.getId());
        return user;
    }
}
