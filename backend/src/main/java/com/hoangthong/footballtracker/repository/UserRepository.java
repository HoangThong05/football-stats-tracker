package com.hoangthong.footballtracker.repository;

import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /**
     * Khoa dong lai toi het giao dich: hai request cung mot link thi request sau doi, roi thay link da bi xoa
     * -> moi link chi dung duoc MOT lan. Phai goi trong giao dich, va khong bao gio voi null.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findByResetToken(String resetToken);

    Optional<User> findByGoogleSub(String googleSub);

    /**
     * Khoa dong tai khoan (SELECT ... FOR UPDATE) trong giao dich dang chay - xep hang cac thao tac phai di lan luot cua
     * CUNG mot nguoi (SR-03: hai lan dat x2 cung luc).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> lockById(@Param("id") Long id);

    /**
     * Gan ma Google vao tai khoan CHUA lien ket. Dieu kien nam ngay trong cau UPDATE nen hai request dong thoi, ke ca
     * tren hai may chu, khong the ghi de lien ket cua nhau. passwordHash: mat khau vua duoc doi giua chung thi xac nhan
     * bang mat khau cu khong con gia tri.
     *
     * @return 1 = da gan, 0 = tai khoan da lien ket hoac vua doi mat khau
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Transactional
    @Query("UPDATE User u SET u.googleSub = :sub, u.emailVerifiedAt = COALESCE(u.emailVerifiedAt, :now) "
            + "WHERE u.id = :id AND u.googleSub IS NULL AND u.passwordHash = :passwordHash")
    int linkGoogle(@Param("id") Long id, @Param("sub") String sub,
                   @Param("passwordHash") String passwordHash, @Param("now") Instant now);

    /** Ghi nhan lan DAU chung minh giu hop thu; lan sau giu nguyen moc cu. */
    @Modifying(flushAutomatically = true)
    @Transactional
    @Query("UPDATE User u SET u.emailVerifiedAt = :now WHERE u.id = :id AND u.emailVerifiedAt IS NULL")
    int markEmailVerified(@Param("id") Long id, @Param("now") Instant now);

    /** Dem theo vai tro - dung de chan viec ha quyen nguoi ADMIN cuoi cung. */
    long countByRole(Role role);
}