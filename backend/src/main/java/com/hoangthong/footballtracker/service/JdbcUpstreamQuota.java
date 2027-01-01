package com.hoangthong.footballtracker.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bang upstream_quota (db/2027-01-01-upstream-quota.sql): MOT dong giu gio cua cac lan goi gan day, tinh theo dong ho cua database.
 * Xin luot la mot cau UPDATE nguyen tu: hai ban backend xin cung luc thi cau thu hai cho khoa dong, roi dem lai tren dong MOI.
 * Cua so 65 s (nguon tinh 60 s): request co the toi nguon tre hon luc xin toi 5 s (thoi gian ket noi toi da, RestClientConfig).
 */
@Component
public class JdbcUpstreamQuota implements UpstreamQuota {

    private static final Logger log = LoggerFactory.getLogger(JdbcUpstreamQuota.class);
    private static final long PAUSE_AFTER_ERROR_MS = 15_000;

    private static final String ACTIVE = "(SELECT coalesce(array_agg(t), '{}') FROM unnest(calls) t WHERE t > clock_timestamp() - interval '65 seconds')";

    private final JdbcTemplate jdbc;
    /** Da biet chac chua co luot truoc moc nay (ms) -> khoi hoi database, ke ca khi bi bam lien tuc. */
    private final Map<Integer, Long> deniedUntil = new ConcurrentHashMap<>();
    private volatile long blockedUntil;
    private volatile long unavailableUntil;

    public JdbcUpstreamQuota(DataSource dataSource) {
        this.jdbc = new JdbcTemplate(dataSource);
        this.jdbc.setQueryTimeout(3);
    }

    @Override
    public Admission tryAcquire(int limit) {
        long now = System.currentTimeMillis();
        if (now < unavailableUntil) return Admission.UNAVAILABLE;
        long wait = Math.max(blockedUntil, deniedUntil.getOrDefault(limit, 0L)) - now;
        if (wait > 0) return Admission.denied((wait + 999) / 1000);
        try {
            int granted = jdbc.update("UPDATE upstream_quota SET calls = " + ACTIVE + " || clock_timestamp()"
                    + " WHERE id = 1 AND blocked_until <= clock_timestamp() AND cardinality(" + ACTIVE + ") < ?", limit);
            if (granted == 1) return Admission.GRANTED;
            // Luot thu 'limit' tinh tu lan goi moi nhat roi khoi cua so thi moi con cho
            List<Double> seconds = jdbc.queryForList("""
                    SELECT extract(epoch FROM greatest(blocked_until, coalesce(
                             (SELECT t FROM unnest(calls) t ORDER BY t DESC OFFSET ? LIMIT 1) + interval '65 seconds', blocked_until))
                           - clock_timestamp())::float8
                      FROM upstream_quota WHERE id = 1""", Double.class, limit - 1);
            if (seconds.isEmpty()) throw new IllegalStateException("upstream_quota khong co dong id = 1");
            long ms = Math.max(0, (long) Math.ceil(seconds.get(0) * 1000));
            deniedUntil.put(limit, System.currentTimeMillis() + ms);
            return Admission.denied((ms + 999) / 1000);
        } catch (RuntimeException ex) {
            unavailableUntil = System.currentTimeMillis() + PAUSE_AFTER_ERROR_MS;
            log.error("Khong hoi duoc so dem luot goi nguon (upstream_quota) -> NGUNG goi football-data, chi hien du lieu da luu: {}", ex.getMessage());
            return Admission.UNAVAILABLE;
        }
    }

    @Override
    public void block(Duration duration) {
        blockedUntil = Math.max(blockedUntil, System.currentTimeMillis() + duration.toMillis()); // ban nay ngung ngay ca khi khong ghi duoc
        try {
            jdbc.update("UPDATE upstream_quota SET blocked_until = greatest(blocked_until, clock_timestamp() + ? * interval '1 millisecond') WHERE id = 1",
                    duration.toMillis());
        } catch (RuntimeException ex) {
            log.error("Khong bao duoc cho cac ban backend khac la nguon da het luot: {}", ex.getMessage());
        }
    }
}
