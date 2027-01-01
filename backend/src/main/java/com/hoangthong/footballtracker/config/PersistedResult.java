package com.hoangthong.footballtracker.config;

import java.time.Duration;
import java.time.Instant;

/** Du lieu bong da duoc giu lai lau dai (bo nho + bang football_data_cache). Ten ham khong bat dau bang get/is de Jackson khong ghi ra JSON. */
public interface PersistedResult {

    /** Luc THUC SU goi nguon - tuoi cua du lieu luon tinh tu day, ke ca sau khi khoi dong lai. */
    Instant fetchedAt();

    /** Ly do KHONG duoc ghi de ban dang co (rong / thieu bat thuong), null = duoc ghi de. */
    String rejectOver(PersistedResult old);

    /** Bao lau thi coi la con moi (chua can hoi lai nguon). Mac dinh la han cua cache. */
    default Duration freshFor(Duration cacheTtl) {
        return cacheTtl;
    }

    /** false = nguon khong noi ro day la mua nao va cung khong co dong nao -> chi giu trong bo nho. */
    default boolean storable() {
        return true;
    }
}
