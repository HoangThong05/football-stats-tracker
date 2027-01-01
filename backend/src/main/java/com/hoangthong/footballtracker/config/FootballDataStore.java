package com.hoangthong.footballtracker.config;

import java.time.Instant;
import java.util.Map;

/**
 * Noi giu du lieu bong da qua cac lan khoi dong lai. Khong bao gio nem loi: database hong thi chay bang bo nho nhu truoc.
 * CHI danh cho man hinh BXH / vua pha luoi / lich / ket qua / chi tiet doi, tran, doi dau. Ti so truc tiep va cham diem du doan doc match_fixture.
 */
public interface FootballDataStore {

    /** Ban da luu cua khoa cache nay, null = khong co / khong doc duoc / khoa khong thuoc loai duoc luu. */
    PersistedResult load(String cacheName, Object key);

    void save(String cacheName, Object key, PersistedResult value);

    /** Ma giai -> lan dong bo lich (MatchSyncService) gan nhat da ghi xong vao match_fixture. */
    Map<String, Instant> lastSyncs();

    void recordSync(String competition, Instant at);

    FootballDataStore NONE = new FootballDataStore() {
        @Override public PersistedResult load(String cacheName, Object key) { return null; }
        @Override public void save(String cacheName, Object key, PersistedResult value) { }
        @Override public Map<String, Instant> lastSyncs() { return Map.of(); }
        @Override public void recordSync(String competition, Instant at) { }
    };
}
