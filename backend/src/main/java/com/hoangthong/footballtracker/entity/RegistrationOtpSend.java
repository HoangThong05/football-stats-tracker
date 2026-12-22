package com.hoangthong.footballtracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Lich su phat ma dang ky (B1.1C) - bo dem BEN VUNG cho gioi han moi email va toan he thong.
 *
 * Tach rieng khoi pending_registration: dong cho bi xoa (het han, xac minh xong, ma bi thay) thi lich su van con, va
 * Render ngu/khoi dong lai cung khong mat. Ghi TRUOC khi gui thu nen loi nha cung cap van bi tinh.
 */
@Entity
@Table(name = "registration_otp_send", indexes = {
        @Index(name = "ix_registration_otp_send_email_sent", columnList = "email_norm, sent_at"),
        @Index(name = "ix_registration_otp_send_sent", columnList = "sent_at")})
public class RegistrationOtpSend {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "email_norm", nullable = false, length = 254)
    private String emailNorm;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    protected RegistrationOtpSend() {
    }

    public RegistrationOtpSend(String emailNorm, Instant sentAt) {
        this.emailNorm = emailNorm;
        this.sentAt = sentAt;
    }
}
