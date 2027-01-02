package com.hoangthong.footballtracker.dto;

import java.util.List;

/**
 * So lieu du doan da gop cua mot nguoi choi, cho ho so cong khai. CHI co so dem: khong tran nao, khong ti so da doan,
 * khong du doan dang cho. Ti le va diem radar do frontend tinh tu cac so dem nay (predictionAnalytics.js).
 *
 * "Dung" = co diem. Diem goc = 3 / 1 / 0, truoc khi nhan doi; awardedPoints = basePoints + bonusPoints.
 */
public record PredictionAnalyticsDto(
        int settled,
        int correct,
        int exact,
        int awardedPoints,
        int basePoints,
        /** Phan diem tang them nho x2. */
        int bonusPoints,
        Recent recent,
        X2 x2,
        Groups groups,
        int currentStreak,
        int longestStreak,
        /** Giai co nhieu du doan da cham nhat dung truoc. */
        List<Competition> competitions
) {

    /** Toi da 10 du doan da cham gan nhat. outcome = dung ket qua, KHONG tinh trung ti so. */
    public record Recent(int settled, int exact, int outcome, int wrong, int basePoints) {
    }

    public record X2(int settled, int correct) {
    }

    /** Cum 5 du doan lien tiep, khong chong nhau, bo cum chua du. steady = cum co it nhat 3 du doan dung. */
    public record Groups(int total, int steady) {
    }

    public record Competition(String competition, int settled, int correct, int exact, int basePoints) {
    }
}
