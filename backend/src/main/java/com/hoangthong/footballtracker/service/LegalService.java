package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.entity.LegalConfirmation.Kind;
import com.hoangthong.footballtracker.entity.LegalConfirmation.Source;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.LegalConfirmationRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Dong y Dieu khoan, da duoc thong bao Chinh sach quyen rieng tu va tu khai du 18 tuoi.
 *
 * LEGAL_VERSION trong (mac dinh) = TAT: khong hoi, khong chan, khong ghi gi. Chi dat khi van ban da duoc duyet va giao
 * dien da mang dung phien ban do (frontend/src/legal.js).
 */
@Service
public class LegalService {

    /** Nhung gi giao dien gui len: phien ban nguoi dung DA THAY va tung xac nhan rieng. */
    public record Submission(String termsVersion, String privacyVersion,
                             boolean acceptTerms, boolean acknowledgePrivacy, boolean confirmAge) {

        /** Chi gia tri true that moi la xac nhan; thieu, chuoi "true" hay 1 deu la chua. null = khong gui gi. */
        public static Submission from(Object raw) {
            if (!(raw instanceof Map<?, ?> m)) {
                return null;
            }
            return new Submission(m.get("termsVersion") instanceof String t ? t : null,
                    m.get("privacyVersion") instanceof String p ? p : null,
                    Boolean.TRUE.equals(m.get("acceptTerms")), Boolean.TRUE.equals(m.get("acknowledgePrivacy")),
                    Boolean.TRUE.equals(m.get("confirmAge")));
        }

        private boolean has(Kind kind) {
            return switch (kind) {
                case TERMS_ACCEPTED -> acceptTerms;
                case PRIVACY_NOTICE_ACKNOWLEDGED -> acknowledgePrivacy;
                case AGE_18_DECLARED -> confirmAge;
            };
        }
    }

    /** outstanding = cac xac nhan con thieu; rong khi tinh nang tat hoac da du. */
    public record Status(boolean required, String termsVersion, String privacyVersion, Set<Kind> outstanding) {
    }

    private final UserRepository users;
    private final LegalConfirmationRepository confirmations;
    private final String termsVersion;
    private final String privacyVersion;

    public LegalService(UserRepository users, LegalConfirmationRepository confirmations,
                        @Value("${app.legal.terms-version:}") String termsVersion,
                        @Value("${app.legal.privacy-version:}") String privacyVersion) {
        this.users = users;
        this.confirmations = confirmations;
        this.termsVersion = termsVersion.trim();
        this.privacyVersion = privacyVersion.isBlank() ? this.termsVersion : privacyVersion.trim();
    }

    public boolean isRequired() {
        return !termsVersion.isEmpty();
    }

    /** @param email null = khach (dang chuan bi dang ky): can ca ba. */
    public Status status(String email) {
        if (!isRequired()) {
            return new Status(false, null, null, Set.of());
        }
        return new Status(true, termsVersion, privacyVersion,
                email == null ? EnumSet.allOf(Kind.class) : outstanding(email));
    }

    /**
     * Chi doi phien ban Chinh sach thi chi thieu phan thong bao Chinh sach; khong bat dong y lai Dieu khoan. Tu khai tuoi
     * chi can mot lan.
     */
    private Set<Kind> outstanding(String email) {
        EnumSet<Kind> missing = EnumSet.allOf(Kind.class);
        for (LegalConfirmationRepository.KindVersion c : confirmations.findByEmail(email)) {
            if (c.getKind() == Kind.AGE_18_DECLARED || versionOf(c.getKind()).equals(c.getVersion())) {
                missing.remove(c.getKind());
            }
        }
        return missing;
    }

    /** Da du xac nhan de dung cac thao tac ghi thong thuong. */
    public boolean isSatisfied(String email) {
        return !isRequired() || outstanding(email).isEmpty();
    }

    public void requireSatisfied(String email) {
        if (!isSatisfied(email)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "legal_confirmation_required");
        }
    }

    /** Goi TRUOC khi tao tai khoan moi. Tinh nang tat thi khong lam gi. */
    public void requireComplete(Submission s) {
        if (isRequired()) {
            check(s, EnumSet.allOf(Kind.class));
        }
    }

    /** Ghi ca ba xac nhan cho tai khoan vua tao. Phai nam trong giao dich tao tai khoan. */
    @Transactional
    public void recordNew(User user, Source source) {
        if (isRequired()) {
            insert(user, EnumSet.allOf(Kind.class), source);
        }
    }

    /** Tai khoan moi + ba xac nhan trong MOT giao dich: hong mot buoc thi khong co gi duoc luu. */
    @Transactional
    public User createWithConfirmations(User user, Submission s, Source source) {
        requireComplete(s);
        User saved = users.saveAndFlush(user);
        recordNew(saved, source);
        return saved;
    }

    /** Tai khoan da co: ghi dung nhung phan con thieu. Goi lai nhieu lan cho cung ket qua, moc gio cu giu nguyen. */
    @Transactional
    public Status accept(String email, Submission s) {
        if (!isRequired()) {
            return status(email);
        }
        User user = users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid_credentials"));
        Set<Kind> missing = outstanding(email);
        check(s, missing);
        insert(user, missing, Source.EXISTING_ACCOUNT);
        return new Status(true, termsVersion, privacyVersion, Set.of());
    }

    private void check(Submission s, Set<Kind> needed) {
        if (s == null || !needed.stream().allMatch(s::has)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "legal_confirmation_required");
        }
        // Nguoi dung phai da thay DUNG van ban dang hieu luc (giao dien cu trong bo nho dem, hoac ban nhap)
        if (!termsVersion.equals(s.termsVersion()) || !privacyVersion.equals(s.privacyVersion())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "legal_version_mismatch");
        }
    }

    private void insert(User user, Set<Kind> kinds, Source source) {
        Instant now = Instant.now();
        for (Kind kind : kinds) {
            confirmations.insertIfAbsent(user.getId(), kind.name(), versionOf(kind), now, source.name());
        }
    }

    private String versionOf(Kind kind) {
        return kind == Kind.PRIVACY_NOTICE_ACKNOWLEDGED ? privacyVersion : termsVersion;
    }
}
