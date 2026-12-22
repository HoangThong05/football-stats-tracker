package com.hoangthong.footballtracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Mot lan dang ky bang email dang cho nhap ma (B1.1C).
 *
 * KHONG phai tai khoan: khong giu cho email, khong co mat khau. Tai khoan chi duoc tao khi ma dung, trong cung giao dich
 * xoa dong nay. Chi luu HMAC cua ma (khoa nam o may chu), khong bao gio luu ma tho.
 */
@Entity
@Table(name = "pending_registration")
public class PendingRegistration {

    @Id
    @Column(name = "email_norm", length = 254)
    private String emailNorm;

    @Column(name = "code_hash", nullable = false, length = 64)
    private String codeHash;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    /** So lan nhap sai cua ma HIEN TAI. Ma moi thi dem lai; tong so ma moi ngay da bi gioi han rieng. */
    @Column(nullable = false)
    private int attempts;

    /** Luc gui ma gan nhat - de chan gui lai trong 60 giay. */
    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    protected PendingRegistration() {
    }

    public PendingRegistration(String emailNorm) {
        this.emailNorm = emailNorm;
    }

    /** Phat ma moi: ma cu het gia tri ngay. */
    public void issue(String codeHash, Instant now, Instant expiresAt) {
        this.codeHash = codeHash;
        this.issuedAt = now;
        this.expiresAt = expiresAt;
        this.attempts = 0;
    }

    public void countFailedAttempt() {
        attempts++;
    }

    public String getEmailNorm() {
        return emailNorm;
    }

    public String getCodeHash() {
        return codeHash;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public int getAttempts() {
        return attempts;
    }

    public Instant getIssuedAt() {
        return issuedAt;
    }
}
