package com.hoangthong.footballtracker.repository;

import com.hoangthong.footballtracker.entity.PendingRegistration;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistration, String> {

    /** Khoa dong (SELECT ... FOR UPDATE): hai lan xac minh / gui lai cung luc phai di lan luot. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PendingRegistration p WHERE p.emailNorm = :email")
    Optional<PendingRegistration> lockByEmail(@Param("email") String email);

    @Modifying
    @Query("DELETE FROM PendingRegistration p WHERE p.expiresAt < :before")
    int deleteExpiredBefore(@Param("before") Instant before);
}
