package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.config.ApiHeaders;
import org.springframework.http.HttpHeaders;

import java.time.Duration;
import java.time.Instant;

/** Gan gio lay du lieu vao header, them co "ban cu" khi du lieu da qua han cache (xem StaleCache). */
final class DataAge {

    private DataAge() {
    }

    static void addTo(HttpHeaders headers, Instant fetchedAt, long ttlMinutes) {
        headers.set(ApiHeaders.DATA_FETCHED_AT, fetchedAt.toString());
        if (isStale(fetchedAt, ttlMinutes)) {
            headers.set(ApiHeaders.DATA_STALE, "true");
        }
    }

    static boolean isStale(Instant fetchedAt, long ttlMinutes) {
        return Duration.between(fetchedAt, Instant.now()).compareTo(Duration.ofMinutes(ttlMinutes)) >= 0;
    }
}
