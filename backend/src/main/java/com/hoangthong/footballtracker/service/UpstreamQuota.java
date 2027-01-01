package com.hoangthong.footballtracker.service;

import java.time.Duration;

/** So dem luot goi football-data.org DUNG CHUNG cho moi ban backend (bang upstream_quota). */
public interface UpstreamQuota {

    /** granted=false, available=false: khong hoi duoc so dem -> KHONG duoc goi nguon (van hien du lieu da luu). */
    record Admission(boolean granted, boolean available, long retryAfterSeconds) {
        static final Admission GRANTED = new Admission(true, true, 0);
        static final Admission UNAVAILABLE = new Admission(false, false, 0);

        static Admission denied(long retryAfterSeconds) {
            return new Admission(false, true, Math.max(1, retryAfterSeconds));
        }
    }

    /** Xin mot luot: chi duoc khi tong so luot moi ban backend da dung trong cua so con duoi limit. */
    Admission tryAcquire(int limit);

    /** Nguon bao het luot (429 / con 0): moi ban backend ngung goi trong khoang nay. */
    void block(Duration duration);

    /** Cho test: khong co ban backend nao khac. */
    UpstreamQuota ALONE = new UpstreamQuota() {
        @Override public Admission tryAcquire(int limit) { return Admission.GRANTED; }
        @Override public void block(Duration duration) { }
    };
}
