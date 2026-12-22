package com.hoangthong.footballtracker.repository;

import com.hoangthong.footballtracker.entity.RegistrationOtpSend;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

public interface RegistrationOtpSendRepository extends JpaRepository<RegistrationOtpSend, Long> {

    /**
     * Khoa chung cua giao dich cho MOI lan phat ma (pg_advisory_xact_lock, tu nha khi commit/rollback).
     * Dem va ghi lich su xay ra sau khoa nay nen gioi han moi email va toan he thong dung ca khi goi dong thoi.
     */
    @Query(value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(:key)) l", nativeQuery = true)
    Integer lockIssuing(@Param("key") long key);

    long countByEmailNormAndSentAtAfter(String emailNorm, Instant after);

    long countBySentAtAfter(Instant after);

    @Modifying
    @Query("DELETE FROM RegistrationOtpSend s WHERE s.sentAt < :before")
    int deleteOlderThan(@Param("before") Instant before);
}
