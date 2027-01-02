package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.dto.PublicProfileDto;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Ho so cong khai cua mot nguoi choi.
 *
 * Chi tra ve nhung gi von da hien o bang xep hang: ten, thanh tich, huy hieu.
 * KHONG co email - xem ghi chu o PublicProfileDto.
 */
@Service
public class PublicProfileService {

    private final UserRepository userRepository;
    private final PredictionRepository predictionRepository;
    private final BadgeService badgeService;
    private final FriendshipService friendshipService;
    private final com.hoangthong.footballtracker.repository.FavoriteTeamRepository favoriteRepository;
    private final com.hoangthong.footballtracker.repository.WeeklyChampionRepository championRepository;

    public PublicProfileService(UserRepository userRepository,
                                PredictionRepository predictionRepository,
                                BadgeService badgeService,
                                FriendshipService friendshipService,
                                com.hoangthong.footballtracker.repository.FavoriteTeamRepository favoriteRepository,
                                com.hoangthong.footballtracker.repository.WeeklyChampionRepository championRepository) {
        this.friendshipService = friendshipService;
        this.userRepository = userRepository;
        this.predictionRepository = predictionRepository;
        this.badgeService = badgeService;
        this.favoriteRepository = favoriteRepository;
        this.championRepository = championRepository;
    }

    public PublicProfileDto get(long userId, String viewerEmail) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "user_not_found"));

        // ADMIN khong phai nguoi choi: khong tra so lieu thi dau, ke ca cua cac du doan cu
        boolean competitor = user.isCompetitor();
        var stats = competitor ? predictionRepository.findProfileStats(userId) : null;

        // Diem tung du doan da cham (cu -> moi) - de ve bieu do va tinh ti le co diem
        var settled = competitor ? predictionRepository.findSettledOrderByDate(userId)
                : java.util.List.<PredictionRepository.SettledRow>of();
        java.util.List<Integer> timeline = settled.stream().map(PredictionRepository.SettledRow::getPoints).toList();
        long hits = timeline.stream().filter(pt -> pt != null && pt > 0).count();
        int hitRate = timeline.isEmpty() ? 0 : (int) Math.round(hits * 100.0 / timeline.size());

        java.util.List<com.hoangthong.footballtracker.dto.FavoriteTeamDto> favorites =
                favoriteRepository.findByUserId(userId).stream()
                        .map(f -> new com.hoangthong.footballtracker.dto.FavoriteTeamDto(
                                f.getTeamId(), f.getTeamName(), f.getTeamCrest()))
                        .toList();

        return new PublicProfileDto(
                user.getId(),
                user.displayNameOrFallback(),
                !competitor,
                user.getAvatarUrl(),
                user.getCoverUrl(),
                user.getCoverPos(),
                user.getCoverX(),
                user.getCoverZoom(),
                user.getCreatedAt().toString(),
                stats == null || stats.getTotalPoints() == null ? 0 : stats.getTotalPoints(),
                stats == null || stats.getScored() == null ? 0 : stats.getScored(),
                stats == null || stats.getExactScores() == null ? 0 : stats.getExactScores(),
                hitRate,
                friendshipService.friendsCount(userId),
                favorites,
                timeline,
                competitor ? championRepository.countByUserId(userId) : 0,
                badgeService.getBadgesForUserId(userId),
                friendshipService.relationWith(viewerEmail, userId).name(),
                competitor ? PredictionAnalytics.summarize(settled) : null,
                competitor ? championRepository.findByUserIdOrderByWeekStartDesc(userId,
                                com.hoangthong.footballtracker.repository.WeeklyChampionRepository.LATEST).stream()
                        .map(com.hoangthong.footballtracker.dto.WeeklyChampionDto::of)
                        .toList() : java.util.List.of());
    }
}
