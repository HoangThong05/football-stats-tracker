package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.client.ApiQuotaTracker;
import com.hoangthong.footballtracker.client.FootballDataClient;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

/** Lop hoi so dem chung, 429 va quyen chay job - khong can database (ban voi PostgreSQL that: JdbcCoordinationTest). */
class UpstreamQuotaTest {

    private static final class Fake implements UpstreamQuota {
        Admission next = Admission.GRANTED;
        final List<Integer> limits = new ArrayList<>();
        Duration blocked;
        @Override public Admission tryAcquire(int limit) { limits.add(limit); return next; }
        @Override public void block(Duration d) { blocked = d; }
    }

    private final Fake shared = new Fake();
    private final FootballDataGuard guard = new FootballDataGuard(System::currentTimeMillis, since -> null, shared);

    private ResponseStatusException refused() {
        return catchThrowableOfType(guard::acquireCore, ResponseStatusException.class);
    }

    @Test
    void khong_hoi_duoc_so_dem_thi_tu_choi_khong_hen_gio() {
        shared.next = UpstreamQuota.Admission.UNAVAILABLE;
        assertThat(refused().getHeaders()).isEmpty();
        assertThatThrownBy(() -> guard.acquireDetail("team:1")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> guard.acquireScheduled(FootballDataGuard.Priority.LIVE)).isInstanceOf(FootballDataGuard.UpstreamBusy.class);
    }

    @Test
    void ban_khac_da_dung_het_thi_tu_choi_kem_gio_va_tra_lai_luot_trong_tien_trinh() {
        shared.next = UpstreamQuota.Admission.denied(37);
        for (int i = 0; i < 20; i++) assertThat(refused().getHeaders().getFirst("Retry-After")).isEqualTo("37");
        shared.next = UpstreamQuota.Admission.GRANTED;
        for (int i = 0; i < 8; i++) guard.acquireCore();
        assertThat(refused()).isNotNull();
    }

    @Test
    void moi_loai_viec_dung_dung_muc_uu_tien() {
        guard.acquireCore();
        guard.inBackground(guard::acquireCore);
        guard.acquireCore();
        guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
        guard.acquireScheduled(FootballDataGuard.Priority.LIVE);
        assertThatThrownBy(() -> guard.acquireDetail("match:1")).isInstanceOf(FootballDataGuard.UpstreamBusy.class); // da dung 5 luot
        assertThat(shared.limits).containsExactly(8, 6, 8, 10, 10);
    }

    @Test
    void nguon_tra_429_hoac_con_0_thi_bao_ngung_cho_moi_ban_backend() throws Exception {
        AtomicInteger status = new AtomicInteger(429);
        HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/", x -> {
            x.getResponseHeaders().add("X-RequestCounter-Reset", "42");
            x.getResponseHeaders().add("X-Requests-Available-Minute", status.get() == 200 ? "0" : "5");
            x.getResponseHeaders().add("Content-Type", "application/json");
            byte[] body = "{\"matches\":[]}".getBytes();
            x.sendResponseHeaders(status.get(), body.length);
            x.getResponseBody().write(body);
            x.close();
        });
        server.start();
        try {
            var client = new FootballDataClient(RestClient.create("http://localhost:" + server.getAddress().getPort()), new ApiQuotaTracker(), shared);
            assertThatThrownBy(() -> client.getTeam(1)).isInstanceOf(HttpClientErrorException.TooManyRequests.class);
            assertThat(shared.blocked).isEqualTo(Duration.ofSeconds(43));
            shared.blocked = null;
            status.set(200);
            client.getTeam(1);
            assertThat(shared.blocked).isEqualTo(Duration.ofSeconds(43));
        } finally {
            server.stop(0);
        }
    }

    static class Job {
        int runs;
        @SingleInstance("x") public void run() { runs++; if (runs == 2) throw new IllegalStateException("hong"); }
    }

    @Test
    void job_chi_chay_khi_co_quyen_va_luon_tra_quyen() {
        List<String> log = new ArrayList<>();
        boolean[] allow = {true};
        JobLease lease = new JobLease() {
            @Override public boolean tryAcquire(String job, Duration d) { log.add("xin"); return allow[0]; }
            @Override public void release(String job) { log.add("tra"); }
        };
        Job job = new Job();
        AspectJProxyFactory factory = new AspectJProxyFactory(job);
        factory.setProxyTargetClass(true);
        factory.addAspect(new SingleInstanceAspect(lease));
        Job proxy = factory.getProxy();
        proxy.run();
        assertThatThrownBy(proxy::run).hasMessage("hong");
        allow[0] = false;
        proxy.run();
        assertThat(job.runs).isEqualTo(2);
        assertThat(log).containsExactly("xin", "tra", "xin", "tra", "xin");
    }
}
