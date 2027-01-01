package com.hoangthong.footballtracker.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hoangthong.footballtracker.config.CacheConfig;
import com.hoangthong.footballtracker.config.FootballDataStore;
import com.hoangthong.footballtracker.config.PersistedResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Bang football_data_cache (db/2027-01-01-football-data-cache.sql). Co y dung JdbcTemplate chu khong phai @Entity: ddl-auto=update
 * se khong tu tao mot bang thieu rang buoc khi quen chay migration - khi do chi con bo nho, app van chay.
 */
@Component
public class JdbcFootballDataStore implements FootballDataStore {

    private static final Logger log = LoggerFactory.getLogger(JdbcFootballDataStore.class);

    /** Tang len khi doi cau truc mot trong cac Result ben duoi: ban cu bi bo qua roi bi ghi de. */
    static final int PAYLOAD_VERSION = 1;
    /** Database loi -> nghi mot luc, khong bat moi nguoi xem cho het thoi gian ket noi. */
    private static final Duration PAUSE_AFTER_ERROR = Duration.ofSeconds(60);

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final FootballDataGuard guard;
    private static final Set<String> DETAIL_KINDS = Set.of("TEAM", "MATCH", "H2H");
    private volatile Instant pausedUntil = Instant.EPOCH;
    private volatile Instant cleanAt = Instant.EPOCH;

    public JdbcFootballDataStore(JdbcTemplate jdbc, ObjectMapper json, FootballDataGuard guard) {
        this.jdbc = jdbc;
        this.json = json;
        this.guard = guard;
    }

    record Row(String dbKey, String kind, Class<? extends PersistedResult> type) {
    }

    /**
     * Khoa cache -> dong trong bang; mua tu dong la ":current", mua chon tay la ":2025" -> khong bao gio lan nhau. null = khong luu:
     * moi ma giai / mua ngoai pham vi (khong de URL tuy y lam day bang). Chi tiet: xem them knownDetail.
     */
    Row rowOf(String cacheName, Object key) {
        switch (cacheName) {
            case CacheConfig.TEAMS_CACHE: return new Row("TEAM:" + key, "TEAM", TeamService.Result.class);
            case CacheConfig.MATCH_DETAIL_CACHE: return new Row("MATCH:" + key, "MATCH", MatchesService.Detail.class);
            case CacheConfig.HISTORY_CACHE: return new Row("H2H:" + key, "H2H", MatchesService.History.class);
            default: break;
        }
        String[] p = String.valueOf(key).split(":");
        if (p.length != 2) return null;
        if (CacheConfig.MATCHES_CACHE.equals(cacheName)) {
            boolean list = p[0].equals("UPCOMING") || p[0].equals("RESULTS");
            return list && guard.allowsCompetition(p[1]) ? new Row(p[0] + ":" + p[1], p[0], MatchesService.Result.class) : null;
        }
        boolean standings = CacheConfig.STANDINGS_CACHE.equals(cacheName);
        if (!standings && !CacheConfig.SCORERS_CACHE.equals(cacheName)) return null;
        Integer season = "null".equals(p[1]) ? null : Integer.valueOf(p[1]);
        if (!guard.allowsCompetition(p[0]) || !guard.allowsSeason(season)) return null;
        String kind = standings ? "STANDINGS" : "SCORERS";
        return new Row(kind + ":" + p[0] + ":" + (season == null ? "current" : season), kind,
                standings ? StandingsService.Result.class : ScorersService.Result.class);
    }

    @Override
    public PersistedResult load(String cacheName, Object key) {
        Row row = rowOf(cacheName, key);
        if (row == null || paused()) return null;
        List<String> found;
        try {
            found = jdbc.queryForList("SELECT payload FROM football_data_cache WHERE cache_key = ? AND payload_version = ?",
                    String.class, row.dbKey(), PAYLOAD_VERSION);
        } catch (RuntimeException ex) {
            return failed("doc", row.dbKey(), ex);
        }
        if (found.isEmpty()) return null;
        try {
            PersistedResult value = json.readValue(found.get(0), row.type());
            return value.fetchedAt() == null ? null : value;
        } catch (Exception ex) {
            log.warn("Ban luu {} khong doc duoc, bo qua: {}", row.dbKey(), ex.getMessage());
            return null;
        }
    }

    @Override
    public void save(String cacheName, Object key, PersistedResult value) {
        Row row = rowOf(cacheName, key);
        if (row == null || !value.storable()) return;
        try {
            String payload = json.writeValueAsString(value);
            if (!DETAIL_KINDS.contains(row.kind()) || knownDetail(row, key)) upsert(row.dbKey(), row.kind(), payload, value.fetchedAt());
        } catch (Exception ex) {
            failed("luu", row.dbKey(), ex);
        }
    }

    /**
     * Chi luu doi / tran co trong match_fixture (6 giai cua app): ma tuy y tren URL khong lam day bang duoc. Nhan tien moi ngay mot lan
     * don ban chi tiet da qua tuoi toi da (khong bao gio duoc hien nua).
     */
    private boolean knownDetail(Row row, Object key) {
        if (paused()) return false;
        Instant now = Instant.now();
        if (now.isAfter(cleanAt)) {
            cleanAt = now.plus(Duration.ofDays(1));
            jdbc.update("DELETE FROM football_data_cache WHERE kind IN ('TEAM', 'MATCH', 'H2H') AND fetched_at < now() - interval '8 days'");
        }
        long id = Long.parseLong(String.valueOf(key));
        return Boolean.TRUE.equals("MATCH".equals(row.kind())
                ? jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM match_fixture WHERE id = ?)", Boolean.class, id)
                : jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM match_fixture WHERE home_team_id = ? OR away_team_id = ?)", Boolean.class, id, id));
    }

    /** Mot cau lenh nguyen tu: hai luong / hai ban backend cung ghi thi ban lay tu nguon MUON hon luon thang. */
    private void upsert(String dbKey, String kind, String payload, Instant fetchedAt) {
        if (paused()) return;
        jdbc.update("""
                INSERT INTO football_data_cache (cache_key, kind, payload, payload_version, fetched_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (cache_key) DO UPDATE
                   SET payload = EXCLUDED.payload, payload_version = EXCLUDED.payload_version, fetched_at = EXCLUDED.fetched_at
                 WHERE EXCLUDED.fetched_at > football_data_cache.fetched_at
                """, dbKey, kind, payload, PAYLOAD_VERSION, OffsetDateTime.ofInstant(fetchedAt, ZoneOffset.UTC));
    }

    @Override
    public Map<String, Instant> lastSyncs() {
        Map<String, Instant> out = new HashMap<>();
        try {
            jdbc.query("SELECT cache_key, fetched_at FROM football_data_cache WHERE kind = 'SYNC'", rs -> {
                out.put(rs.getString(1).substring("SYNC:".length()), rs.getObject(2, OffsetDateTime.class).toInstant());
            });
        } catch (RuntimeException ex) {
            failed("doc", "SYNC", ex);
        }
        return out;
    }

    @Override
    public void recordSync(String competition, Instant at) {
        try {
            upsert("SYNC:" + competition, "SYNC", "{}", at);
        } catch (RuntimeException ex) {
            failed("luu", "SYNC:" + competition, ex);
        }
    }

    private boolean paused() {
        return Instant.now().isBefore(pausedUntil);
    }

    private PersistedResult failed(String action, String dbKey, Exception ex) {
        pausedUntil = Instant.now().plus(PAUSE_AFTER_ERROR);
        log.warn("Khong {} duoc football_data_cache [{}], tam dung bo nho: {}", action, dbKey, ex.getMessage());
        return null;
    }
}
