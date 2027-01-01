package com.hoangthong.footballtracker.client;

import com.hoangthong.footballtracker.service.UpstreamQuota;
import com.hoangthong.footballtracker.client.dto.MatchDetailApiResponse;
import com.hoangthong.footballtracker.client.dto.MatchesApiResponse;
import com.hoangthong.footballtracker.client.dto.ScorersApiResponse;
import com.hoangthong.footballtracker.client.dto.StandingsApiResponse;
import com.hoangthong.footballtracker.client.dto.TeamApiResponse;
import com.hoangthong.footballtracker.client.dto.TeamsApiResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.LocalDate;
import java.util.Collection;
import java.util.function.Supplier;

/**
 * Lop DUY NHAT chiu trach nhiem goi football-data.org.
 * Tach rieng ra de sau nay doi API/nha cung cap chi phai sua o day.
 *
 * Moi phan hoi deu kem header cho biet con bao nhieu request trong phut nay.
 * Khi sap het, football-data.org KHONG bao loi ma GIU CHAM request (~10-15s),
 * nen ta ghi log canh bao de biet truoc.
 */
@Component
public class FootballDataClient {

    private static final Logger log = LoggerFactory.getLogger(FootballDataClient.class);

    /** Header football-data.org tra ve: so request con lai trong phut hien tai. */
    private static final String REMAINING_HEADER = "X-Requests-Available-Minute";

    /** Con <= nguong nay thi canh bao (request tiep theo co the bi lam cham). */
    private static final int LOW_QUOTA_THRESHOLD = 2;

    private final RestClient restClient;
    private final ApiQuotaTracker quotaTracker;
    private final UpstreamQuota quota;

    public FootballDataClient(RestClient footballDataRestClient, ApiQuotaTracker quotaTracker, UpstreamQuota quota) {
        this.quota = quota;
        this.restClient = footballDataRestClient;
        this.quotaTracker = quotaTracker;
    }

    /** @param season nam bat dau mua giai (vd 2025 = mua 2025/26), null = "mua hien tai" theo football-data.org. */
    public StandingsApiResponse getStandings(String competitionCode, Integer season) {
        return exchange(() -> restClient.get()
                .uri(uriBuilder -> {
                    uriBuilder.path("/competitions/{code}/standings");
                    if (season != null) {
                        uriBuilder.queryParam("season", season);
                    }
                    return uriBuilder.build(competitionCode);
                })
                .retrieve()
                .toEntity(StandingsApiResponse.class));
    }

    /**
     * Lay danh sach tran dau trong khoang [dateFrom, dateTo] (dinh dang ISO yyyy-MM-dd).
     * Gioi han theo ngay de payload nho, khong keo ca mua giai ve.
     */
    public MatchesApiResponse getMatches(String competitionCode, LocalDate dateFrom, LocalDate dateTo) {
        return exchange(() -> restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/competitions/{code}/matches")
                        .queryParam("dateFrom", dateFrom.toString())
                        .queryParam("dateTo", dateTo.toString())
                        .build(competitionCode))
                .retrieve()
                .toEntity(MatchesApiResponse.class));
    }

    /**
     * Tran cua NHIEU giai trong mot lan goi. Kiem tren nguon that 2027-01-01: toi da 10 ngay, va KHONG tinh ngay dateTo.
     * Moi tran co competition.code.
     */
    public MatchesApiResponse getMatchesOf(Collection<String> competitionCodes, LocalDate dateFrom, LocalDate dateToExclusive) {
        return exchange(() -> restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/matches")
                        .queryParam("competitions", String.join(",", competitionCodes))
                        .queryParam("dateFrom", dateFrom.toString())
                        .queryParam("dateTo", dateToExclusive.toString())
                        .build())
                .retrieve()
                .toEntity(MatchesApiResponse.class));
    }

    public MatchDetailApiResponse getMatchDetail(long matchId) {
        return exchange(() -> restClient.get()
                .uri("/matches/{id}", matchId)
                .retrieve()
                .toEntity(MatchDetailApiResponse.class));
    }

    public TeamApiResponse getTeam(long teamId) {
        return exchange(() -> restClient.get()
                .uri("/teams/{id}", teamId)
                .retrieve()
                .toEntity(TeamApiResponse.class));
    }

    /** Moi doi cua mot giai kem HLV + doi hinh, trong MOT lan goi. */
    public TeamsApiResponse getTeamsOf(String competitionCode) {
        return exchange(() -> restClient.get()
                .uri("/competitions/{code}/teams", competitionCode)
                .retrieve()
                .toEntity(TeamsApiResponse.class));
    }

    /**
     * Lich su tran da dien ra cua 1 doi trong khoang [dateFrom, dateTo], moi nhat truoc.
     * Dung de tinh lich su doi dau giua 2 doi (loc theo doi thu o phia service).
     * PHAI truyen dateFrom/dateTo: khong truyen thi football-data.org tra ve rong
     * (da kiem chung thuc te), khong nhu tai lieu chinh thuc gợi y.
     */
    public MatchesApiResponse getTeamMatches(long teamId, LocalDate dateFrom, LocalDate dateTo) {
        return exchange(() -> restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/teams/{id}/matches")
                        .queryParam("status", "FINISHED")
                        .queryParam("dateFrom", dateFrom.toString())
                        .queryParam("dateTo", dateTo.toString())
                        .queryParam("limit", 500)
                        .build(teamId))
                .retrieve()
                .toEntity(MatchesApiResponse.class));
    }

    /**
     * @param season nam bat dau mua giai (vd 2025 = mua 2025/26), null = de football-data.org
     *               tu chon "mua hien tai" (co the tra loi neu mua do chua co du lieu vua pha luoi -
     *               xem ScorersService, noi se goi lai co chi dinh season khi lan dau that bai).
     */
    public ScorersApiResponse getScorers(String competitionCode, Integer season) {
        return exchange(() -> restClient.get()
                .uri(uriBuilder -> {
                    uriBuilder.path("/competitions/{code}/scorers");
                    if (season != null) {
                        uriBuilder.queryParam("season", season);
                    }
                    return uriBuilder.build(competitionCode);
                })
                .retrieve()
                .toEntity(ScorersApiResponse.class));
    }

    /** Ghi log quota con lai roi tra ve body. Nguon bao het luot -> MOI ban backend ngung goi toi khi duoc goi lai. */
    private <T> T exchange(Supplier<ResponseEntity<T>> call) {
        ResponseEntity<T> response;
        try {
            response = call.get();
        } catch (HttpClientErrorException.TooManyRequests ex) {
            Duration wait = cooldown(ex.getResponseHeaders());
            quota.block(wait);
            log.warn("football-data.org tra 429 -> ngung goi {} s.", wait.toSeconds());
            throw ex;
        }
        logRemainingQuota(response.getHeaders());
        return response.getBody();
    }

    /** Retry-After hoac X-RequestCounter-Reset (giay); thieu / vo ly thi 60 s. Cong 1 s vi header lam tron. */
    static Duration cooldown(HttpHeaders headers) {
        for (String name : new String[]{"Retry-After", "X-RequestCounter-Reset"}) {
            String value = headers == null ? null : headers.getFirst(name);
            if (value != null && value.trim().matches("\\d{1,4}")) {
                return Duration.ofSeconds(Math.min(600, Long.parseLong(value.trim()) + 1));
            }
        }
        return Duration.ofSeconds(60);
    }

    private void logRemainingQuota(HttpHeaders headers) {
        String value = headers.getFirst(REMAINING_HEADER);
        if (value == null) {
            return;
        }
        try {
            int remaining = Integer.parseInt(value.trim());
            // Ngoai ghi log, nho lai de trang quan tri xem duoc (xem ApiQuotaTracker)
            quotaTracker.record(remaining);
            if (remaining <= 0) {
                quota.block(cooldown(headers)); // ke ca khi luot bi dung ngoai so dem (vd script anh cau thu)
            }

            if (remaining <= LOW_QUOTA_THRESHOLD) {
                log.warn("Sap het quota football-data.org: con {} request trong phut nay. "
                        + "Vuot qua, API se giu cham cac request tiep theo (~10-15s).", remaining);
            } else {
                log.debug("Quota football-data.org con lai: {} request/phut", remaining);
            }
        } catch (NumberFormatException ex) {
            // Header khong phai so -> bo qua, khong lam hong request chinh.
        }
    }
}
