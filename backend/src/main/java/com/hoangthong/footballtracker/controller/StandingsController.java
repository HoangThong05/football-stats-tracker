package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.config.ApiHeaders;
import com.hoangthong.footballtracker.dto.StandingRow;
import com.hoangthong.footballtracker.service.StandingsService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API cua BAN. Frontend goi vao day, khong bao gio goi thang football-data.org.
 * Vi du: GET http://localhost:8080/api/standings/PL
 *
 * Ma giai dau thuong dung:
 *   PL  = Premier League   |  PD = La Liga     |  BL1 = Bundesliga
 *   SA  = Serie A          |  FL1 = Ligue 1    |  CL  = Champions League
 */
@RestController
@RequestMapping("/api/standings")
public class StandingsController {

    private final StandingsService service;

    @Value("${app.cache.ttl-minutes:30}")
    private long cacheTtlMinutes = 30;

    public StandingsController(StandingsService service) {
        this.service = service;
    }

    /** season (tuy chon): nam bat dau mua giai, vd ?season=2024 = xem lai mua 2024/25. */
    @GetMapping("/{code}")
    public ResponseEntity<List<StandingRow>> getStandings(
            @PathVariable String code, @RequestParam(required = false) Integer season) {
        StandingsService.Result result = service.getStandings(code.toUpperCase(), season);
        return ResponseEntity.ok()
                .header(ApiHeaders.SEASON_LABEL, result.seasonLabel() != null ? result.seasonLabel() : "")
                .header(ApiHeaders.SEASON_START, result.seasonStart() != null ? result.seasonStart() : "")
                .headers(h -> DataAge.addTo(h, result.fetchedAt(), cacheTtlMinutes))
                .body(result.rows());
    }
}
