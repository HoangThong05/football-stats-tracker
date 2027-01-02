package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.dto.ForumDto;
import com.hoangthong.footballtracker.service.ForumService;
import com.hoangthong.footballtracker.service.WriteRateLimiter;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

@RestController
@RequestMapping("/api/forum")
public class ForumController {

    /*
     * Nguong chan spam, tinh theo tung tai khoan. Dat rong rai - nguoi dung that khong
     * bao gio cham toi, chi chan script goi lien tuc. Dang bai it hon binh luan vi mot
     * bai la mot muc rieng tren bang tin, cham hon nhieu thi la co van de.
     */
    private static final Duration TEN_MIN = Duration.ofMinutes(10);
    private static final Duration ONE_MIN = Duration.ofMinutes(1);
    private static final Duration ONE_HOUR = Duration.ofHours(1);
    private static final int POST_PER_10MIN = 15;
    private static final int COMMENT_PER_10MIN = 40;
    private static final int EDIT_PER_10MIN = 40;
    private static final int LIKE_PER_MIN = 100;
    private static final int REPORT_PER_HOUR = 20;

    private final ForumService service;
    private final WriteRateLimiter limiter;

    public ForumController(ForumService service, WriteRateLimiter limiter) {
        this.service = service;
        this.limiter = limiter;
    }

    /**
     * Danh sach bai viet. Khach chua dang nhap van doc duoc.
     *
     * viewerEmail null -> khong biet da thich bai nao, va khong duoc xoa gi.
     * author: chi lay bai cua mot nguoi (tab Hoat dong tren ho so). Bo trong = bang tin nhu cu.
     */
    @GetMapping("/posts")
    public List<ForumDto.Post> feed(@AuthenticationPrincipal String viewerEmail,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(required = false) Long author) {
        return service.feed(viewerEmail, page, author);
    }

    /** Mot bai duy nhat kem het binh luan - dung khi bam vao mot dong trong chuong. */
    @GetMapping("/posts/{id}")
    public ForumDto.Post onePost(@AuthenticationPrincipal String viewerEmail, @PathVariable long id) {
        return service.onePost(viewerEmail, id);
    }

    /** Nhung viec nguoi khac vua lam voi bai/binh luan cua minh - noi dung cua chuong. */
    @GetMapping("/notifications")
    public List<ForumDto.Notification> notifications(@AuthenticationPrincipal String email) {
        return service.notifications(email);
    }

    /** Thong bao admin go bai/cmt cua minh, kem ly do - hien tren chuong. */
    @GetMapping("/moderation-notices")
    public List<ForumDto.ModerationNotice> moderationNotices(@AuthenticationPrincipal String email) {
        return service.moderationNotices(email);
    }

    @PostMapping("/posts")
    public void create(@AuthenticationPrincipal String email,
                       @RequestBody ForumDto.CreatePostRequest body) {
        limiter.check("forum-post", email, POST_PER_10MIN, TEN_MIN);
        service.createPost(email, body.content(), body.imageUrl());
    }

    /** Sua phan chu cua bai. Chi tac gia, va chi trong 1 gio dau. */
    @PutMapping("/posts/{id}")
    public void editPost(@AuthenticationPrincipal String email, @PathVariable long id,
                         @RequestBody ForumDto.EditRequest body) {
        limiter.check("forum-edit", email, EDIT_PER_10MIN, TEN_MIN);
        service.editPost(email, id, body.content());
    }

    /** Xoa bai. Tac gia trong 24 gio dau, admin thi bat ky luc nao. reason: admin go cua nguoi khac. */
    @DeleteMapping("/posts/{id}")
    public void delete(@AuthenticationPrincipal String email, @PathVariable long id,
                       @RequestParam(required = false) String reason) {
        service.deletePost(email, id, reason);
    }

    /** Sua binh luan. Chi tac gia, va chi trong 1 gio dau. */
    @PutMapping("/comments/{id}")
    public void editComment(@AuthenticationPrincipal String email, @PathVariable long id,
                            @RequestBody ForumDto.EditRequest body) {
        limiter.check("forum-edit", email, EDIT_PER_10MIN, TEN_MIN);
        service.editComment(email, id, body.content());
    }

    /** Xoa binh luan. Tac gia trong 24 gio dau, admin thi bat ky luc nao. reason: admin go cua nguoi khac. */
    @DeleteMapping("/comments/{id}")
    public void deleteComment(@AuthenticationPrincipal String email, @PathVariable long id,
                              @RequestParam(required = false) String reason) {
        service.deleteComment(email, id, reason);
    }

    /**
     * So bai + binh luan moi ke tu moc thoi gian frontend gui len.
     *
     * Frontend tu nho moc "lan cuoi mo dien dan" o may cua no - khong luu tren may chu:
     * mot bang nua chi de ghi "da xem den dau" la khong dang, va moc do sai lech mot
     * chut cung khong gay hai gi.
     */
    @GetMapping("/unread")
    public java.util.Map<String, Long> unread(@AuthenticationPrincipal String email,
                                              @RequestParam String since) {
        java.time.Instant moc;
        try {
            moc = java.time.Instant.parse(since);
        } catch (java.time.format.DateTimeParseException e) {
            // Moc hong (nguoi dung xoa localStorage, gia tri la) -> coi nhu chua co gi moi
            return java.util.Map.of("count", 0L);
        }
        return java.util.Map.of("count", service.unreadCount(email, moc));
    }

    @PostMapping("/posts/{id}/comments")
    public void comment(@AuthenticationPrincipal String email, @PathVariable long id,
                        @RequestBody ForumDto.CommentRequest body) {
        limiter.check("forum-comment", email, COMMENT_PER_10MIN, TEN_MIN);
        service.comment(email, id, body.content(), body.imageUrl(), body.parentId());
    }

    /** Tha / doi / go cam xuc bai viet. Body: { "type": "LIKE"|"LOVE"|"HAHA"|"WOW"|"SAD"|"ANGRY" }. */
    @PostMapping("/posts/{id}/react")
    public void reactPost(@AuthenticationPrincipal String email, @PathVariable long id,
                          @RequestBody(required = false) java.util.Map<String, String> body) {
        limiter.check("forum-react", email, LIKE_PER_MIN, ONE_MIN);
        service.reactToPost(email, id, com.hoangthong.footballtracker.entity.ReactionType.fromString(body == null ? null : body.get("type")));
    }

    /** Tha / doi / go cam xuc BINH LUAN. Body: { "type": ... }. */
    @PostMapping("/comments/{id}/react")
    public void reactComment(@AuthenticationPrincipal String email, @PathVariable long id,
                             @RequestBody(required = false) java.util.Map<String, String> body) {
        limiter.check("forum-react", email, LIKE_PER_MIN, ONE_MIN);
        service.reactToComment(email, id, com.hoangthong.footballtracker.entity.ReactionType.fromString(body == null ? null : body.get("type")));
    }

    /** Ai da tha cam xuc vao bai nay - cho hop "ai da tha". Doc cong khai. */
    @GetMapping("/posts/{id}/reactions")
    public List<ForumDto.Reactor> postReactors(@PathVariable long id) {
        return service.postReactors(id);
    }

    /** Ai da tha cam xuc vao binh luan nay. Doc cong khai. */
    @GetMapping("/comments/{id}/reactions")
    public List<ForumDto.Reactor> commentReactors(@PathVariable long id) {
        return service.commentReactors(id);
    }

    @PostMapping("/posts/{id}/report")
    public void report(@AuthenticationPrincipal String email, @PathVariable long id,
                       @RequestBody(required = false) ForumDto.ReportRequest body) {
        limiter.check("forum-report", email, REPORT_PER_HOUR, ONE_HOUR);
        service.report(email, id, body == null ? null : body.reason());
    }
}
