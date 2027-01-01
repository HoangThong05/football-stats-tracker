package com.hoangthong.footballtracker.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import com.hoangthong.footballtracker.service.FootballDataGuard;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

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
     * BXH / vua pha luoi / lich + ket qua: qua TTL van giu ban cu toi da staleHours (StaleCache), ke ca qua lan khoi dong lai. Doi bong: het han la bo nhu cu.
     */
    @Bean
    public CacheManager cacheManager(FootballDataGuard guard, FootballDataStore persistent) {
        Duration ttl = Duration.ofMinutes(ttlMinutes);
        List<Cache> caches = new ArrayList<>();
        for (String name : List.of(STANDINGS_CACHE, MATCHES_CACHE, SCORERS_CACHE)) {
            caches.add(new StaleCache(name, ttl, Duration.ofHours(staleHours), maxSize,
                    guard::hasSpareUserCall, Thread::startVirtualThread, System::nanoTime, persistent));
        }
        caches.add(new CaffeineCache(TEAMS_CACHE,
                Caffeine.newBuilder().expireAfterWrite(ttl).maximumSize(maxSize).build()));
        SimpleCacheManager manager = new SimpleCacheManager();
        manager.setCaches(caches);
        return manager;
    }
}
