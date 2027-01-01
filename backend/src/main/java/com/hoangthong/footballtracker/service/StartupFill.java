package com.hoangthong.footballtracker.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;

/**
 * Sau khi khoi dong: dua BXH + vua pha luoi mua hien tai cua 6 giai vao bo nho, MOI NHIP MOT muc va chi khi con du luot cho nguoi dung.
 * Binh thuong chung co san trong database nen gan nhu khong ton luot; lan deploy dau tien (bang trong) thi mat vai phut.
 * Moi nhip cung nap them toi da hai muc chi tiet neu van con luot thua (DetailFill). Lich / ket qua do MatchSyncService lo.
 */
@Component
public class StartupFill {

    private static final Logger log = LoggerFactory.getLogger(StartupFill.class);
    /** Nguon hong keo dai thi bo cuoc: nguoi xem van nap duoc nhu thuong. */
    private static final int MAX_ATTEMPTS = 40;

    private record Item(String name, Runnable load) {
    }

    private final FootballDataGuard guard;
    private final DetailFill details;
    private final Deque<Item> todo = new ArrayDeque<>();
    private int attempts;

    public StartupFill(StandingsService standings, ScorersService scorers, FootballDataGuard guard, DetailFill details) {
        this.details = details;
        this.guard = guard;
        for (String code : MatchSyncService.COMPETITIONS) todo.add(new Item("BXH " + code, () -> standings.getStandings(code, null)));
        for (String code : MatchSyncService.COMPETITIONS) todo.add(new Item("vua pha luoi " + code, () -> scorers.getScorers(code, null)));
    }

    @Scheduled(initialDelayString = "${app.cache.fill-initial-delay-ms:20000}", fixedDelayString = "${app.cache.fill-interval-ms:30000}")
    public void fillNext() {
        fillMain();
        for (int i = 0; i < 2; i++) details.fillNext();
    }

    private void fillMain() {
        if (todo.isEmpty() || attempts >= MAX_ATTEMPTS || !guard.hasSpareUserCall()) return;
        attempts++;
        Item item = todo.poll();
        try {
            guard.inBackground(item.load());
        } catch (RuntimeException ex) {
            todo.addLast(item);
            log.info("Chua nap duoc {}: {}", item.name(), ex.getMessage());
        }
        if (todo.isEmpty()) log.info("Da nap xong BXH + vua pha luoi sau khi khoi dong.");
    }
}
