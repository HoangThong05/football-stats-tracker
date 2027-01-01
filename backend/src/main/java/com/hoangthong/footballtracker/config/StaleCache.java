package com.hoangthong.footballtracker.config;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.support.AbstractValueAdaptingCache;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;
import java.util.function.BooleanSupplier;
import java.util.function.LongSupplier;

/**
 * Cache giu ban tot gan nhat them mot thoi gian sau khi het han (ttl), chi danh cho @Cacheable(sync = true):
 * - con han: tra ngay nhu cu;
 * - het han nhung chua qua staleWindow: tra NGAY ban cu, dong thoi lam moi o nen - moi khoa mot lan mot, va chi khi con du
 *   luot goi nguon (mayRefresh). Lam moi loi thi giu ban cu (loi khong bao gio thanh du lieu), 60 s sau moi thu lai;
 * - bo nho chua co (vua khoi dong lai): lay ban trong database (FootballDataStore), tuoi tinh tu luc goi nguon that;
 * - ca hai deu khong co: goi nguon, request trung khoa cho chung mot lan nap, loi thi nem ra va khong luu.
 * Ban moi rong / thieu bat thuong (PersistedResult.rejectOver) khong duoc ghi de ban dang co.
 * @Cacheable thuong (khong sync) di qua lookup(): chi thay ban con han.
 */
public class StaleCache extends AbstractValueAdaptingCache {

    private static final Logger log = LoggerFactory.getLogger(StaleCache.class);
    private static final long RETRY_AFTER_FAILURE_NANOS = Duration.ofSeconds(60).toNanos();
    /** Nguon tra rong bat thuong thuong keo dai: hoi lai thua hon de khong phi luot. */
    private static final long RETRY_AFTER_REJECT_NANOS = Duration.ofMinutes(10).toNanos();

    /** generation: lan bam "xoa cache" gan nhat ma ban nay da duoc hoi lai nguon (xem clear). */
    private record Entry(Object value, long storedAt, int generation) {
    }

    private final String name;
    private final long ttlNanos;
    private final long maxAgeNanos;
    private final Cache<Object, Entry> store;
    private final BooleanSupplier mayRefresh;
    private final Executor executor;
    private final LongSupplier nanos;
    private final FootballDataStore persistent;
    private final Set<Object> refreshing = ConcurrentHashMap.newKeySet();
    private final Map<Object, Long> retryAt = new ConcurrentHashMap<>();
    private volatile int generation;

    public StaleCache(String name, Duration ttl, Duration staleWindow, long maxSize,
                      BooleanSupplier mayRefresh, Executor executor, LongSupplier nanos, FootballDataStore persistent) {
        super(true);
        this.name = name;
        this.ttlNanos = ttl.toNanos();
        this.maxAgeNanos = ttl.plus(staleWindow).toNanos();
        this.mayRefresh = mayRefresh;
        this.executor = executor;
        this.nanos = nanos;
        this.persistent = persistent;
        this.store = Caffeine.newBuilder()
                .expireAfterWrite(ttl.plus(staleWindow))
                .maximumSize(maxSize)
                .ticker(nanos::getAsLong)
                .build();
    }

    private long age(Entry e) {
        return nanos.getAsLong() - e.storedAt();
    }

    private boolean isFresh(Entry e) {
        long fresh = e.value() instanceof PersistedResult p ? p.freshFor(Duration.ofNanos(ttlNanos)).toNanos() : ttlNanos;
        return age(e) < fresh;
    }

    /** Qua tuoi toi da thi coi nhu khong co (ban lay tu database vao bo nho tre hon luc no duoc goi). */
    private Entry usable(Entry e) {
        return e != null && age(e) < maxAgeNanos ? e : null;
    }

    private Entry entry(Object value) {
        return new Entry(toStoreValue(value), nanos.getAsLong(), generation);
    }

    private Entry fromDatabase(Object key) {
        PersistedResult saved = persistent.load(name, key);
        if (saved == null) return null;
        long age = Math.max(0, Duration.between(saved.fetchedAt(), Instant.now()).toNanos());
        return usable(new Entry(saved, nanos.getAsLong() - age, 0));
    }

    /** Luc goi nguon cua ban dang giu (bo nho, khong co thi database), null = chua co. Khong bao gio goi nguon. */
    public Instant savedAt(Object key) {
        Entry e = usable(store.getIfPresent(key));
        if (e == null) {
            e = fromDatabase(key);
            if (e != null) store.asMap().putIfAbsent(key, e);
        }
        return e != null && e.value() instanceof PersistedResult p ? p.fetchedAt() : null;
    }

    @Override
    protected Object lookup(Object key) {
        Entry e = store.getIfPresent(key);
        return e != null && isFresh(e) && e.generation() == generation ? e.value() : null;
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> T get(Object key, Callable<T> loader) {
        Entry e = usable(store.getIfPresent(key));
        if (e == null || e.generation() != generation) e = loadNow(key, loader);
        if (!isFresh(e)) refresh(key, loader);
        return (T) fromStoreValue(e.value());
    }

    /** Khoa theo key: nhieu nguoi cung cho thi chi mot lan doc database / goi nguon. */
    private Entry loadNow(Object key, Callable<?> loader) {
        Entry[] fetched = new Entry[1];
        Entry result = store.asMap().compute(key, (k, current) -> {
            Entry have = usable(current);
            if (have == null) have = fromDatabase(k);
            if (have != null && have.generation() == generation) return have;
            Entry fresh;
            try {
                fresh = entry(loader.call());
            } catch (Exception ex) {
                if (have == null) throw new ValueRetrievalException(k, loader, ex);
                retryAt.put(k, nanos.getAsLong() + RETRY_AFTER_FAILURE_NANOS);   // admin xoa cache luc nguon ban -> van con ban cu
                return new Entry(have.value(), have.storedAt(), generation);
            }
            if (have != null && rejected(k, fresh, have)) {
                return new Entry(have.value(), have.storedAt(), generation);
            }
            fetched[0] = fresh;
            return fresh;
        });
        if (fetched[0] != null) persist(key, fetched[0]);
        return result;
    }

    private void refresh(Object key, Callable<?> loader) {
        Long wait = retryAt.get(key);
        if (wait != null && nanos.getAsLong() - wait < 0) return;
        if (!mayRefresh.getAsBoolean() || !refreshing.add(key)) return;
        executor.execute(() -> {
            try {
                retryAt.remove(key);
                // Ban backend khac (luc deploy co hai) vua lam moi roi thi dung luon, khong ton them luot
                Entry saved = fromDatabase(key);
                if (saved != null && isFresh(saved)) {
                    store.put(key, new Entry(saved.value(), saved.storedAt(), generation));
                } else {
                    replace(key, entry(loader.call()));
                }
            } catch (Exception ex) {
                retryAt.put(key, nanos.getAsLong() + RETRY_AFTER_FAILURE_NANOS);
                log.info("Chua lam moi duoc {} [{}], giu ban cu: {}", name, key, ex.getMessage());
            } finally {
                refreshing.remove(key);
            }
        });
    }

    @Override
    public void put(Object key, Object value) {
        replace(key, entry(value));
    }

    private void replace(Object key, Entry fresh) {
        Entry kept = store.asMap().compute(key, (k, current) -> {
            Entry have = usable(current);
            if (have == null) have = fromDatabase(k);
            return have != null && (newer(have, fresh) || rejected(k, fresh, have)) ? have : fresh;
        });
        if (kept == fresh) persist(key, fresh);
    }

    private static boolean newer(Entry have, Entry fresh) {
        return have.value() instanceof PersistedResult h && fresh.value() instanceof PersistedResult f
                && h.fetchedAt().isAfter(f.fetchedAt());
    }

    private boolean rejected(Object key, Entry fresh, Entry have) {
        if (!(fresh.value() instanceof PersistedResult f) || !(have.value() instanceof PersistedResult h)) return false;
        String reason = f.rejectOver(h);
        if (reason == null) return false;
        retryAt.put(key, nanos.getAsLong() + RETRY_AFTER_REJECT_NANOS);
        log.warn("Nguon tra du lieu bat thuong cho {} [{}], giu ban cu: {}", name, key, reason);
        return true;
    }

    private void persist(Object key, Entry e) {
        if (e.value() instanceof PersistedResult value) executor.execute(() -> persistent.save(name, key, value));
    }

    @Override
    public void evict(Object key) {
        store.invalidate(key);
    }

    /**
     * Nut "xoa cache" cua admin: lan xem toi hoi lai nguon NGAY nhu truoc, nhung het luot / nguon loi thi van con ban da luu de hien
     * (khong xoa database).
     */
    @Override
    public void clear() {
        generation++;
        retryAt.clear();
    }

    @Override
    public String getName() {
        return name;
    }

    @Override
    public Object getNativeCache() {
        return store;
    }
}
