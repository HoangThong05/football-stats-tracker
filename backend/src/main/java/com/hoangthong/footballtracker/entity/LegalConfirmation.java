package com.hoangthong.footballtracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

/**
 * Mot xac nhan phap ly cua mot tai khoan. Chi them dong, khong sua, khong ghi de: khong co dong = CHUA xac nhan (tai khoan
 * cu khong duoc dien ho). Ghi qua LegalConfirmationRepository.insertIfAbsent.
 *
 * Cung dinh nghia voi script backend/db/2026-12-25-legal-confirmation.sql
 */
@Entity
@Table(name = "legal_confirmation", uniqueConstraints = @UniqueConstraint(
        name = "ux_legal_confirmation_user_kind_version", columnNames = {"user_id", "kind", "version"}))
public class LegalConfirmation {

    /** Ba viec KHAC nhau. Khong viec nao la dong y chung cho moi muc dich xu ly du lieu ca nhan. */
    public enum Kind {
        /** Dong y Dieu khoan. version = phien ban Dieu khoan. */
        TERMS_ACCEPTED,
        /** Da duoc thong bao Chinh sach quyen rieng tu (khong phai dong y). version = phien ban Chinh sach. */
        PRIVACY_NOTICE_ACKNOWLEDGED,
        /** Tu khai du 18 tuoi (khong phai xac minh tuoi). version = phien ban Dieu khoan luc tu khai. */
        AGE_18_DECLARED
    }

    public enum Source { REGISTER_EMAIL, REGISTER_GOOGLE, EXISTING_ACCOUNT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private Kind kind;

    @Column(nullable = false, length = 20)
    private String version;

    /** Gio may chu, khong lay tu trinh duyet. */
    @Column(nullable = false)
    private Instant confirmedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Source source;

    protected LegalConfirmation() {
        // JPA can
    }
}
