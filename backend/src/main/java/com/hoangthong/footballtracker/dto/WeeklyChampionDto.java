package com.hoangthong.footballtracker.dto;

import java.time.Instant;

/** Mot lan Nhat tuan: moc dau tuan, so diem, va luc duoc trao (de chuong xep + danh dau da xem). */
public record WeeklyChampionDto(Instant weekStart, int points, Instant awardedAt) {

    public static WeeklyChampionDto of(com.hoangthong.footballtracker.entity.WeeklyChampion c) {
        return new WeeklyChampionDto(c.getWeekStart(), c.getPoints(), c.getCreatedAt());
    }
}
