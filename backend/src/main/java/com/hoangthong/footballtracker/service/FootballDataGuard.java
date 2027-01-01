package com.hoangthong.footballtracker.service;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.hoangthong.footballtracker.client.ApiQuotaTracker;
import com.hoangthong.footballtracker.config.ApiHeaders;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.Set;
import java.util.function.Function;
import java.util.function.LongSupplier;

/**
 * Hai lop: (1) cua so va ngan sach TRONG tien trinh nay (duoi day) chan som, khong ton database; (2) UpstreamQuota - so dem dung chung
 * cho moi ban backend, la lop quyet dinh. Khong hoi duoc lop 2 thi khong goi nguon. Muc uu tien: LIVE 10, USER 8, BACKGROUND 6, DETAIL 4
 * (chi duoc goi khi tong so luot da dung con duoi so do).
 *
 * SR-06: football-data.org goi mien phi cho 10 request / phut / khoa, dung CHUNG cho nguoi dung va cron dong bo.
 *
 * Mot cua so truot 60 s dem MOI lan duoc phep goi ra ngoai (ghi ngay luc cho phep -> tinh ca request dang bay), kiem va
 * ghi trong cung mot khoi synchronized (nhieu request dong thoi khong vuot duoc):
 * - nguoi dung (cache truot): toi da UPSTREAM_LIMIT - SCHEDULED_RESERVE = 8 trong 60 s, het thi 503 upstream_busy ngay, kem Retry-After;
 * - ti so truc tiep / sua tran ket: toi da 10, luon con it nhat 2 luot; het thi BO NHIP, nhip sau thu lai - khong bao gio goi vuot.
 * Header X-Requests-Available-Minute (ApiQuotaTracker) chi dung de SIET THEM khi khoa con bi dung o noi khac: lay so con
 * lai thap nhat trong 60 s; header thieu / cu hon 60 s -> bo qua; ve muon / sai thu tu -> khong noi long duoc.
 *
 * Them hai ngan sach nho theo nhom (CORE: BXH / vua pha luoi / lich / ket qua 6 giai; DETAIL: doi / tran / doi dau) de
 * nhom nay khong an het phan cua nhom kia, va nho ma doi / tran / doi dau khong ton tai 6 gio. Khong dua vao IP.
 */
@Component
public class FootballDataGuard {

    /** Dung 6 giai cua app (frontend constants.js LEAGUES). */
    public static final Set<String> COMPETITIONS = Set.of("PL", "PD", "BL1", "SA", "FL1", "CL");
    public static final int UPSTREAM_LIMIT = 10;
    static final int SCHEDULED_RESERVE = 2;
    private static final long WINDOW_MS = 60_000;

    public enum Priority {
        /** Ti so truc tiep, sua tran bi ket (cham diem du doan phu thuoc vao day). */
        LIVE(UPSTREAM_LIMIT),
        /** Nguoi dung dang cho du lieu chua tung co. */
        USER(UPSTREAM_LIMIT - SCHEDULED_RESERVE),
        /** Dong bo lich, lam moi cache, nap sau khoi dong, trang doi va doi dau. */
        BACKGROUND(6),
        /**
         * Trang chi tiet tran: thap nhat, vi moi tran mot khoa rieng nen nhu cau gan nhu vo han (thu tai 10 nguoi: de ngang muc USER thi
         * BXH va vua pha luoi khong bao gio duoc lam moi), ma het luot van con match_fixture de hien.
         */
        DETAIL(4);

        final int limit;

        Priority(int limit) {
            this.limit = limit;
        }
    }

    private final UpstreamQuota shared;
    /** Luong dang lam viec nen: acquireCore cua no dung muc BACKGROUND. */
    private final ThreadLocal<Boolean> background = new ThreadLocal<>();

    private final Bucket core;
    private final Bucket detail;
    private final LongSupplier millis;
    private final Function<Instant, ApiQuotaTracker.Snapshot> lowestHeaderSince;
    /** Moc (ms) cua moi lan duoc phep goi trong 60 s gan nhat - ca nguoi dung lan cron. */
    private final ArrayDeque<Long> admitted = new ArrayDeque<>();
    private final Cache<String, Boolean> missing = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofHours(6))
            .maximumSize(20_000)
            .build();

    @Autowired
    public FootballDataGuard(ApiQuotaTracker quota, UpstreamQuota shared) {
        this(System::currentTimeMillis, quota::lowestSince, shared);
    }

    /** Cho test va noi khong co Spring: khong co header. */
    public FootballDataGuard() {
        this(new ApiQuotaTracker(), UpstreamQuota.ALONE);
    }

    FootballDataGuard(LongSupplier millis, Function<Instant, ApiQuotaTracker.Snapshot> lowestHeaderSince, UpstreamQuota shared) {
        this.millis = millis;
        this.shared = shared;
        this.lowestHeaderSince = lowestHeaderSince;
        LongSupplier nanos = () -> millis.getAsLong() * 1_000_000L;
        // CORE dot 8 (hoi 8/phut), DETAIL dot 3 (hoi 3/phut); tong nguoi dung van bi cua so chung chan o 8 / 60 s
        this.core = new Bucket(8, Duration.ofMillis(7_500), nanos);
        this.detail = new Bucket(3, Duration.ofSeconds(20), nanos);
    }

    /** Chi 6 giai cua app. Ngoai danh sach thi service tra dung ket qua "khong co du lieu" nhu truoc, khong goi ra ngoai. */
    public boolean allowsCompetition(String code) {
        return code != null && COMPETITIONS.contains(code);
    }

    /** Mua (nam bat dau) null hoac trong [nam nay - 3, nam nay + 1]: frontend chi cho chon mua hien tai va 2 mua truoc. */
    public boolean allowsSeason(Integer season) {
        if (season == null) return true;
        int year = Year.now(ZoneOffset.UTC).getValue();
        return season >= year - 3 && season <= year + 1;
    }

    /** Truoc moi lan goi ra ngoai cua nhom CORE (chi chay khi cache truot). */
    public void acquireCore() {
        admit(background.get() != null ? Priority.BACKGROUND : Priority.USER, core);
    }

    /** Kiem nhanh trong tien trinh nay: con du luot de lam moi o nen? (acquireCore van hoi so dem chung truoc khi goi that.) */
    public synchronized boolean hasSpareUserCall() {
        return hasSpare(Priority.BACKGROUND);
    }

    public synchronized boolean hasSpare(Priority priority) {
        return usedInWindow(millis.getAsLong()) < priority.limit;
    }

    /** Chay viec nen: moi lan goi nguon ben trong chi dung muc BACKGROUND, nhuong nguoi dung va ti so truc tiep. */
    public void inBackground(Runnable work) {
        background.set(Boolean.TRUE);
        try {
            work.run();
        } finally {
            background.remove();
        }
    }

    /** Truoc moi lan goi ra ngoai cua nhom DETAIL. key = "team:57" / "match:123" / "h2h:1:2". Ma da biet khong ton tai -> 404, khong ton luot. */
    public void acquireDetail(String key) {
        if (missing.getIfPresent(key) != null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "not_found");
        }
        // Trang tran da co match_fixture do khi het luot; trang doi / doi dau thi khong, va DetailFill lam nhu cau cua chung huu han
        admit(key.startsWith("match:") ? Priority.DETAIL : Priority.BACKGROUND, detail);
    }

    /** Nguon tra 404/403 cho khoa nay -> nho 6 gio, lan sau khong ton luot. */
    public void rememberMissing(String key) {
        missing.put(key, Boolean.TRUE);
    }

    /** Truoc moi lan job nen goi ra ngoai. Het luot thi nem UpstreamBusy NGAY: job bo nhip va thu lai sau, khong cho, khong goi vuot. */
    public void acquireScheduled(Priority priority) {
        admit(priority, null);
    }

    /**
     * Nguon noi RO mua nay khong co du lieu -> rong hop le, duoc luu cache. Chi co mot dang (kiem tren nguon that 2027-01-01, voi 6 giai
     * hop le): 404 {"message":"The resource you are looking for does not exist."}. Ma so thoi la khong du: 400 con la "Your API token is
     * invalid.", 403 la thieu quyen, 404 la cung co the do proxy. Tat ca phan con lai la loi -> 503 qua unavailable(), @Cacheable khong luu.
     */
    static boolean meansNoData(RestClientException ex) {
        return ex instanceof HttpClientErrorException http
                && http.getStatusCode().value() == 404
                && http.getResponseBodyAsString().contains("The resource you are looking for does not exist");
    }

    /** Cung phan hoi voi lich thi dau / ket qua khi nguon loi (MatchesService). Khong co Retry-After: giao dien bao loi, khong tu goi lai. */
    static ResponseStatusException unavailable(RestClientException cause) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Nguon du lieu dang qua tai hoac tam gian doan. Thu lai sau it phut.", cause);
    }

    private void admit(Priority priority, Bucket bucket) {
        long now;
        synchronized (this) {
            now = millis.getAsLong();
            // Kiem cua so chung TRUOC roi moi tru ngan sach nhom -> khong mat luot oan khi bi tu choi
            if (usedInWindow(now) >= priority.limit || (bucket != null && !bucket.tryAcquire())) {
                throw new UpstreamBusy(secondsUntilSlot(now, priority.limit, bucket));
            }
            admitted.addLast(now);
        }
        // Ngoai khoa: hoi database khong duoc chan cac request khac
        UpstreamQuota.Admission answer = shared.tryAcquire(priority.limit);
        if (answer.granted()) return;
        synchronized (this) {
            admitted.removeLastOccurrence(now);
            if (bucket != null) bucket.giveBack();
        }
        throw answer.available() ? new UpstreamBusy(answer.retryAfterSeconds()) : new UpstreamBusy();
    }

    /** So luot da dung trong 60 s (chi goi khi dang giu khoa this). */
    private int usedInWindow(long now) {
        while (!admitted.isEmpty() && admitted.peekFirst() <= now - WINDOW_MS) admitted.pollFirst();
        return usedAt(now);
    }

    /** Nhu usedInWindow nhung chi doc, nen hoi duoc ca thoi diem sap toi (gia su khong ai goi them). */
    private int usedAt(long now) {
        int used = (int) admitted.stream().filter(t -> t > now - WINDOW_MS).count();
        ApiQuotaTracker.Snapshot low = lowestHeaderSince.apply(Instant.ofEpochMilli(now - WINDOW_MS));
        if (low != null && low.remaining() != null && low.seenAt() != null) {
            long seen = low.seenAt().toEpochMilli();
            // >= : luot cap cung mili-giay voi luc nhan header cung phai tinh (dem trung chi lam chat hon, khong noi long)
            long after = admitted.stream().filter(t -> t >= seen).count();
            used = Math.max(used, (int) (UPSTREAM_LIMIT - Math.max(0, low.remaining()) + after));
        }
        return used;
    }

    /** So giay (1..61) toi khi muc nay lai co luot, neu khong ai dung them: hoi truoc dung quy tac cua usedAt. */
    private long secondsUntilSlot(long now, int limit, Bucket bucket) {
        long s = bucket == null ? 1 : Math.max(1, (bucket.millisUntilToken() + 999) / 1_000);
        while (s < 61 && usedAt(now + s * 1_000) >= limit) s++;
        return s;
    }

    /** 503 upstream_busy: het luot goi nguon, KHONG phai bao tri. Kem Retry-After de giao dien cho dung mot lan roi hoi lai. */
    static final class UpstreamBusy extends ResponseStatusException {
        private final HttpHeaders headers = new HttpHeaders();

        UpstreamBusy(long retryAfterSeconds) {
            super(HttpStatus.SERVICE_UNAVAILABLE, "upstream_busy");
            headers.set(ApiHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds));
        }

        /** Khong hoi duoc so dem chung: nhu loi nguon, khong hen gio -> giao dien khong tu hoi lai. */
        UpstreamBusy() {
            super(HttpStatus.SERVICE_UNAVAILABLE, "Nguon du lieu dang qua tai hoac tam gian doan. Thu lai sau it phut.");
        }

        @Override
        public HttpHeaders getHeaders() {
            return headers;
        }
    }

    /** Token bucket don gian (goi trong khoi synchronized cua guard). */
    static final class Bucket {
        private final int capacity;
        private final long refillNanos;
        private final LongSupplier clock;
        private double tokens;
        private long last;

        Bucket(int capacity, Duration refillEvery, LongSupplier clock) {
            this.capacity = capacity;
            this.refillNanos = refillEvery.toNanos();
            this.clock = clock;
            this.tokens = capacity;
            this.last = clock.getAsLong();
        }

        synchronized boolean tryAcquire() {
            long now = clock.getAsLong();
            tokens = Math.min(capacity, tokens + (now - last) / (double) refillNanos);
            last = now;
            if (tokens >= 1) {
                tokens -= 1;
                return true;
            }
            return false;
        }

        synchronized void giveBack() {
            tokens = Math.min(capacity, tokens + 1);
        }

        /** Con bao lau nua thi co 1 luot (0 = dang co). */
        synchronized long millisUntilToken() {
            double have = Math.min(capacity, tokens + (clock.getAsLong() - last) / (double) refillNanos);
            return have >= 1 ? 0 : (long) Math.ceil((1 - have) * refillNanos / 1_000_000d);
        }
    }
}
