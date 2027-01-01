package com.hoangthong.footballtracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;

@Entity
@Table(name = "app_user", uniqueConstraints = @UniqueConstraint(columnNames = "email"),
        // Cung ten voi script backend/db/2026-12-21-sr01-google-account-linking.sql
        indexes = @Index(name = "ux_app_user_google_sub", columnList = "google_sub", unique = true))
// Chi ghi cot da doi: doi ten / doi anh cung luc voi doi mat khau khong duoc ghi de lai mat khau cu
@DynamicUpdate
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role = Role.USER;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    /**
     * Tai khoan bi khoa thi khong dang nhap duoc va moi request kem token deu bi tu choi.
     *
     * Kieu Boolean (cho phep null) chu KHONG phai boolean nguyen thuy, va coi null la
     * "khong bi khoa": Hibernate chay che do update se them cot nay vao bang DA CO SAN
     * du lieu. Khai bao NOT NULL ma khong co gia tri mac dinh thi Postgres tu choi thang
     * lenh ALTER TABLE, app khong khoi dong duoc. De null thi cac dong cu doc ra la
     * binh thuong, khong ai bi khoa oan.
     */
    @Column
    private Boolean enabled;

    /**
     * Ten nguoi khac nhin thay o bang xep hang va trong phong dau.
     *
     * Truoc day cac bang do hien EMAIL DAY DU cua moi nguoi, ma bang xep hang du doan la
     * trang cong khai - ai vao cung doc duoc dia chi email cua nguoi choi. null = chua
     * dat, khi do dung ten trung tinh kieu Fan2841 (xem defaultName()), KHONG lay tu email.
     */
    @Column(length = 30)
    private String displayName;

    /**
     * Anh dai dien. null = chua dat -> giao dien tu ve vong tron chu cai dau cua ten.
     *
     * Chi luu DUONG DAN tren Cloudinary chu khong luu file: o dia cua Render goi free
     * la o dia tam, moi lan trien khai lai la sach tron - anh nguoi dung tai len se
     * bien mat. Xem them ghi chu o frontend/src/cloudinary.js.
     */
    // 500 = bang cot image_url cua ForumPost, va bang ImageUrl.MAX_LENGTH ben service.
    // Khong tham chieu thang hang so do: entity khong nen phu thuoc vao tang service.
    @Column(length = 500)
    private String avatarUrl;

    /**
     * Ma huy hieu nguoi dung chon "ghim" hien canh ten (tren ho so cua minh + ho so cong
     * khai). null = khong ghim gi. Chi nhan huy hieu ho DA dat (kiem o BadgeService).
     */
    @Column(length = 20)
    private String featuredBadge;

    /**
     * Anh bia (banner tren dau trang ho so). null = chua dat -> giao dien ve vach san co
     * mac dinh. Chi luu duong dan Cloudinary; nhan ca GIF de lam anh bia dong.
     */
    @Column(length = 500)
    private String coverUrl;

    /**
     * Vi tri doc (0-100%) cua anh bia - de nguoi dung keo chon phan nao hien ra (giong
     * Facebook). null = giua (50). Chi co y nghia khi coverUrl khac null.
     */
    @Column
    private Integer coverPos;

    /** Vi tri ngang (0-100%) cua anh bia. null = giua (50). */
    @Column
    private Integer coverX;

    /** Do phong to anh bia (100 = vua khung, toi da 300). null = 100. */
    @Column
    private Integer coverZoom;

    /**
     * Tang len moi lan doi mat khau, de vo hieu toan bo token da phat truoc do.
     *
     * Khong co no thi doi mat khau gan nhu vo nghia ve bao mat: JWT song 24 gio va
     * khong the thu hoi, nen ke da trom duoc token van dung tiep binh thuong den het
     * han - dung luc nan nhan tuong minh vua khoa cua lai.
     *
     * null = token phat truoc khi co tinh nang nay -> coi la 0, khop voi claim thieu,
     * nen nguoi dang dang nhap khong bi da ra ngoai luc trien khai.
     */
    @Column
    private Integer tokenVersion;

    /**
     * false = tai khoan tao bang Google, chua tu dat mat khau bao gio.
     *
     * Tai khoan kieu do van co passwordHash (chuoi ngau nhien) nhung chu nhan khong
     * he biet no. Bat ho nhap "mat khau hien tai" thi khong bao gio dung duoc - phai
     * cho dat thang mat khau moi, phien dang nhap da la bang chung danh tinh roi.
     *
     * null = tai khoan cu, coi nhu CO mat khau (dung voi hau het), truong hop con lai
     * van con duong quen mat khau de tu dat.
     */
    @Column
    private Boolean hasPassword;

    /**
     * Cho phep nguoi khac thay trang thai "dang hoat dong" (cham xanh) hay khong.
     * null = tai khoan cu -> mac dinh BAT (giong Facebook).
     */
    @Column
    private Boolean showOnlineStatus;

    /**
     * Ma nguoi dung on dinh cua Google (claim "sub"). null = chua lien ket Google (SR-01).
     *
     * Dang nhap Google nhan nguoi theo MA NAY chu khong theo email: email trung nhau khong chung minh la cung mot nguoi
     * - ai cung dang ky truoc duoc bang email cua nguoi khac. updatable = false: chi UserRepository.linkGoogle duoc ghi,
     * moi lan save() khac khong the vo tinh xoa hay doi lien ket.
     */
    @Column(updatable = false)
    private String googleSub;

    /**
     * Lan dau co BANG CHUNG chu tai khoan giu hop thu nay: token Google da xac minh, hoac mo link dat lai mat khau.
     * null = chua tung chung minh. Chi de ghi nhan - KHONG tu no cho phep lien ket Google.
     */
    @Column(updatable = false)
    private Instant emailVerifiedAt;

    protected User() {
        // JPA can
    }

    public User(String email, String passwordHash) {
        this.email = email;
        this.passwordHash = passwordHash;
    }

    /** Tai khoan tao tu mot danh tinh Google da xac minh. Chu nhan khong biet mat khau (chuoi ngau nhien). */
    /** Dang ky bang email da nhap dung ma (B1.1C): nguoi dang ky giu hop thu va tu dat mat khau. */
    public static User fromVerifiedRegistration(String email, String passwordHash, Instant verifiedAt) {
        User user = new User(email, passwordHash);
        user.hasPassword = true;
        user.emailVerifiedAt = verifiedAt;
        return user;
    }

    public static User fromGoogle(String email, String passwordHash, String googleSub) {
        User user = new User(email, passwordHash);
        user.hasPassword = false;
        user.googleSub = googleSub;
        user.emailVerifiedAt = Instant.now();
        return user;
    }

    public Long getId() {
        return id;
    }

    public String getGoogleSub() {
        return googleSub;
    }

    public Instant getEmailVerifiedAt() {
        return emailVerifiedAt;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    /** ADMIN la tai khoan van hanh: khong du doan, khong diem, khong xep hang, khong huy hieu. */
    public boolean isCompetitor() {
        return role != Role.ADMIN;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    /** null = tai khoan cu -> mac dinh cho hien trang thai hoat dong. */
    public boolean isShowOnlineStatus() {
        return showOnlineStatus == null || showOnlineStatus;
    }

    public void setShowOnlineStatus(boolean show) {
        this.showOnlineStatus = show;
    }

    /** null = tai khoan cu, co truoc khi co tinh nang khoa -> coi nhu binh thuong. */
    public boolean isEnabled() {
        return enabled == null || enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    /** null hoac chuoi rong deu luu thanh null - "go anh" va "chua bao gio dat" la mot. */
    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = (avatarUrl == null || avatarUrl.isBlank()) ? null : avatarUrl;
    }

    public String getFeaturedBadge() {
        return featuredBadge;
    }

    /** Huy hieu hien canh ten cho nguoi khac xem: an voi ADMIN, du lieu cu trong DB giu nguyen. */
    public String shownBadge() {
        return isCompetitor() ? featuredBadge : null;
    }

    public void setFeaturedBadge(String featuredBadge) {
        this.featuredBadge = (featuredBadge == null || featuredBadge.isBlank()) ? null : featuredBadge;
    }

    public String getCoverUrl() {
        return coverUrl;
    }

    /** null hoac rong deu luu thanh null - "go anh bia" va "chua bao gio dat" la mot. */
    public void setCoverUrl(String coverUrl) {
        this.coverUrl = (coverUrl == null || coverUrl.isBlank()) ? null : coverUrl;
    }

    /** Vi tri doc anh bia, 50 (giua) neu chua dat. */
    public int getCoverPos() {
        return coverPos == null ? 50 : coverPos;
    }

    /** Cat ve khoang hop le 0-100. */
    public void setCoverPos(Integer coverPos) {
        this.coverPos = coverPos == null ? null : Math.max(0, Math.min(100, coverPos));
    }

    public int getCoverX() {
        return coverX == null ? 50 : coverX;
    }

    public void setCoverX(Integer coverX) {
        this.coverX = coverX == null ? null : Math.max(0, Math.min(100, coverX));
    }

    /** Do phong to, 100-300%. Mac dinh 100. */
    public int getCoverZoom() {
        return coverZoom == null ? 100 : coverZoom;
    }

    public void setCoverZoom(Integer coverZoom) {
        this.coverZoom = coverZoom == null ? null : Math.max(100, Math.min(300, coverZoom));
    }

    /** Ten de hien ra ngoai. Chua dat thi dung ten trung tinh, khong lien quan gi toi email. */
    public String displayNameOrFallback() {
        if (displayName != null && !displayName.isBlank()) {
            return displayName;
        }
        return defaultName(id);
    }

    /**
     * Ten mac dinh, vd Fan2841: tinh tu ma tai khoan nen co dinh va khong trung giua cac tai khoan. Khong luu vao
     * database, nen tai khoan cu cung dung duoc ngay ma khong phai sua du lieu. Truoc day lay phan truoc dau @ cua
     * email, lo ten that cua nguoi dung.
     */
    public static String defaultName(Long id) {
        return id == null ? "Fan" : "Fan" + (1000 + id);
    }

    /** null = token doi cu, coi la 0. */
    public int getTokenVersion() {
        return tokenVersion == null ? 0 : tokenVersion;
    }

    /** Goi sau moi lan doi mat khau: moi token da phat deu het gia tri. */
    public void bumpTokenVersion() {
        this.tokenVersion = getTokenVersion() + 1;
    }

    /** null = tai khoan cu, coi nhu da co mat khau. */
    public boolean hasPassword() {
        return hasPassword == null || hasPassword;
    }

    public void setHasPassword(boolean hasPassword) {
        this.hasPassword = hasPassword;
    }

    @Column
private String resetToken;

@Column
private Instant resetTokenExpiry;

public String getResetToken() { return resetToken; }
public Instant getResetTokenExpiry() { return resetTokenExpiry; }

public void setResetToken(String resetToken) { this.resetToken = resetToken; }
public void setResetTokenExpiry(Instant resetTokenExpiry) { this.resetTokenExpiry = resetTokenExpiry; }

public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
}
