package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.PredictionAnalyticsDto;
import com.hoangthong.footballtracker.repository.PredictionRepository.SettledRow;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Gop cac du doan DA CHAM thanh so dem. Cung dinh nghia voi summarize() trong frontend/src/predictionAnalytics.js (ho so
 * cua chinh minh) - sua mot ben thi sua ca hai; bo du lieu chung: src/test/resources/prediction-analytics-cases.json.
 */
final class PredictionAnalytics {

    static final int RECENT = 10;
    static final int GROUP_SIZE = 5;
    static final int GROUP_STEADY = 3;
    static final int MAX_GROUPS = 10;

    private PredictionAnalytics() {
    }

    /** Diem goc truoc x2: 6 -> 3, 2 -> 1. */
    static int basePoints(int points) {
        return points == 6 || points == 2 ? points / 2 : points;
    }

    /** @param rows cu -> moi */
    static PredictionAnalyticsDto summarize(List<SettledRow> rows) {
        Tally all = new Tally();
        Tally recent = new Tally();
        Tally x2 = new Tally();
        Map<String, Tally> byCompetition = new LinkedHashMap<>();
        int awarded = 0;
        int run = 0;
        int longest = 0;
        for (int i = 0; i < rows.size(); i++) {
            SettledRow row = rows.get(i);
            int base = basePoints(row.getPoints());
            awarded += row.getPoints();
            all.add(base);
            if (i >= rows.size() - RECENT) {
                recent.add(base);
            }
            if (Boolean.TRUE.equals(row.getDoubled())) {
                x2.add(base);
            }
            byCompetition.computeIfAbsent(row.getCompetition(), c -> new Tally()).add(base);
            run = base > 0 ? run + 1 : 0;
            longest = Math.max(longest, run);
        }

        List<PredictionAnalyticsDto.Competition> competitions = new ArrayList<>();
        byCompetition.forEach((code, t) -> competitions.add(
                new PredictionAnalyticsDto.Competition(code, t.settled, t.correct, t.exact, t.base)));
        competitions.sort(Comparator.comparingInt(PredictionAnalyticsDto.Competition::settled).reversed()
                .thenComparing(PredictionAnalyticsDto.Competition::competition));

        return new PredictionAnalyticsDto(
                all.settled, all.correct, all.exact, awarded, all.base, awarded - all.base,
                new PredictionAnalyticsDto.Recent(recent.settled, recent.exact, recent.correct - recent.exact,
                        recent.settled - recent.correct, recent.base),
                new PredictionAnalyticsDto.X2(x2.settled, x2.correct),
                groups(rows), run, longest, competitions);
    }

    /** Chia tu du doan DAU TIEN de cum da du khong doi khi co them du doan; lay toi da 10 cum moi nhat. */
    private static PredictionAnalyticsDto.Groups groups(List<SettledRow> rows) {
        int complete = rows.size() / GROUP_SIZE;
        int first = Math.max(0, complete - MAX_GROUPS);
        int steady = 0;
        for (int g = first; g < complete; g++) {
            long correct = rows.subList(g * GROUP_SIZE, (g + 1) * GROUP_SIZE).stream()
                    .filter(r -> r.getPoints() > 0).count();
            if (correct >= GROUP_STEADY) {
                steady++;
            }
        }
        return new PredictionAnalyticsDto.Groups(complete - first, steady);
    }

    private static final class Tally {
        private int settled;
        private int correct;
        private int exact;
        private int base;

        private void add(int points) {
            settled++;
            base += points;
            if (points > 0) {
                correct++;
            }
            if (points == PredictionScoringService.POINTS_EXACT_SCORE) {
                exact++;
            }
        }
    }
}
