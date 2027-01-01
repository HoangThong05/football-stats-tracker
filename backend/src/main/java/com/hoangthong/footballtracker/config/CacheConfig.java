package com.hoangthong.footballtracker.config;

import com.hoangthong.footballtracker.service.FootballDataGuard;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.function.BooleanSupplier;

/**
 * Cache dung Caffeine. Nho co cache nay, ta khong goi football-data.org moi lan
 * nguoi dung tai trang => tranh vuot gioi han 10 request/phut cua goi mien phi.
 *
 * TTL mac dinh 30 phut: du lieu bong da (bang xep hang, vua pha luoi) khong doi
 * theo tung phut. TTL cang dai => cang it request => cang it bi API lam cham (throttle).
 * Doi qua app.cache.ttl-minutes neu muon.
 */
@Configuration
public class CacheConfig {

    public static final String STANDINGS_CACHE = "standings";
    public static final String MATCHES_CACHE = "matches";
    public static final String TEAMS_CACHE = "teams";
    public static final String SCORERS_CACHE = "scorers";
    public static final String MATCH_DETAIL_CACHE = "matchDetails";
    /** Tran da xong trong mot nam cua mot doi, de tinh doi dau. */
    public static final String HISTORY_CACHE = "teamHistory";
    /** Doi hinh, HLV, lich su doi dau: it doi, ngay lay lai mot lan la du (tran vua xong duoc ghep tu match_fixture). */
    private static final Duration SLOW_TTL = Duration.ofHours(24);

    private final long ttlMinutes;
    private final long maxSize;
    private final long staleHours;

    public CacheConfig(
            @Value("${app.cache.ttl-minutes:30}") long ttlMinutes,
            @Value("${app.cache.max-size:200}") long maxSize,
            @Value("${app.cache.stale-hours:168}") long staleHours) {
        this.ttlMinutes = ttlMinutes;
        this.maxSize = maxSize;
        this.staleHours = staleHours;
    }

    /**
     * Moi cache: qua TTL van giu ban cu, tong tuoi toi da ttl + staleHours (StaleCache), ke ca qua lan khoi dong lai.
     * Lam moi o nen chi khi con luot thua (chi tiet tran: muc DETAIL, con lai: BACKGROUND).
     */
    @Bean
    public CacheManager cacheManager(FootballDataGuard guard, FootballDataStore persistent) {
        Duration ttl = Duration.ofMinutes(ttlMinutes);
        List<Cache> caches = new ArrayList<>();
        Duration maxAge = ttl.plus(Duration.ofHours(staleHours));
        Executor background = work -> Thread.startVirtualThread(() -> guard.inBackground(work));
        for (String name : List.of(STANDINGS_CACHE, MATCHES_CACHE, SCORERS_CACHE)) {
            caches.add(new StaleCache(name, ttl, maxAge.minus(ttl), maxSize, guard::hasSpareUserCall, background, System::nanoTime, persistent));
        }
        for (String name : List.of(TEAMS_CACHE, MATCH_DETAIL_CACHE, HISTORY_CACHE)) {
            boolean match = MATCH_DETAIL_CACHE.equals(name);
            Duration kindTtl = match ? ttl : SLOW_TTL;
            BooleanSupplier spare = match ? () -> guard.hasSpare(FootballDataGuard.Priority.DETAIL) : guard::hasSpareUserCall;
            caches.add(new StaleCache(name, kindTtl, maxAge.minus(kindTtl), maxSize, spare, background, System::nanoTime, persistent));
        }
        SimpleCacheManager manager = new SimpleCacheManager();
        manager.setCaches(caches);
        return manager;
    }
}
