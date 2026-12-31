package com.hoangthong.footballtracker.config;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.support.AbstractValueAdaptingCache;

import java.time.Duration;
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
 * - chua co gi: nap nhu cu, request trung khoa cho chung mot lan nap, loi thi nem ra va khong luu.
 * @Cacheable thuong (chi tiet tran, doi dau) di qua lookup(): chi thay ban con han, dung nhu truoc.
 */
public class StaleCache extends AbstractValueAdaptingCache {

    private static final Logger log = LoggerFactory.getLogger(StaleCache.class);
    private static final long RETRY_AFTER_FAILURE_NANOS = Duration.ofSeconds(60).toNanos();

    private record Entry(Object value, long storedAt) {
    }

    private final String name;
    private final long ttlNanos;
    private final Cache<Object, Entry> store;
    private final BooleanSupplier mayRefresh;
    private final Executor executor;
    private final LongSupplier nanos;
    private final Set<Object> refreshing = ConcurrentHashMap.newKeySet();
    private final Map<Object, Long> failedAt = new ConcurrentHashMap<>();

    public StaleCache(String name, Duration ttl, Duration staleWindow, long maxSize,
                      BooleanSupplier mayRefresh, Executor executor, LongSupplier nanos) {
        super(true);
        this.name = name;
        this.ttlNanos = ttl.toNanos();
        this.mayRefresh = mayRefresh;
        this.executor = executor;
        this.nanos = nanos;
        this.store = Caffeine.newBuilder()
                .expireAfterWrite(ttl.plus(staleWindow))
                .maximumSize(maxSize)
                .ticker(nanos::getAsLong)
                .build();
    }

    private boolean isFresh(Entry e) {
        return nanos.getAsLong() - e.storedAt() < ttlNanos;
    }

    private Entry entry(Object value) {
        return new Entry(toStoreValue(value), nanos.getAsLong());
    }

    @Override
    protected Object lookup(Object key) {
        Entry e = store.getIfPresent(key);
        return e != null && isFresh(e) ? e.value() : null;
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T> T get(Object key, Callable<T> loader) {
        Entry e = store.getIfPresent(key);
        if (e == null) {
            e = store.get(key, k -> {
                try {
                    return entry(loader.call());
                } catch (Exception ex) {
                    throw new ValueRetrievalException(k, loader, ex);
                }
            });
        } else if (!isFresh(e)) {
            refresh(key, loader);
        }
        return (T) fromStoreValue(e.value());
    }

    private void refresh(Object key, Callable<?> loader) {
        Long failed = failedAt.get(key);
        if (failed != null && nanos.getAsLong() - failed < RETRY_AFTER_FAILURE_NANOS) return;
        if (!mayRefresh.getAsBoolean() || !refreshing.add(key)) return;
        executor.execute(() -> {
            try {
                store.put(key, entry(loader.call()));
                failedAt.remove(key);
            } catch (Exception ex) {
                failedAt.put(key, nanos.getAsLong());
                log.info("Chua lam moi duoc {} [{}], giu ban cu: {}", name, key, ex.getMessage());
            } finally {
                refreshing.remove(key);
            }
        });
    }

    @Override
    public void put(Object key, Object value) {
        store.put(key, entry(value));
        failedAt.remove(key);
    }

    @Override
    public void evict(Object key) {
        store.invalidate(key);
    }

    @Override
    public void clear() {
        store.invalidateAll();
        failedAt.clear();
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
