package com.hoangthong.footballtracker.service;

import com.hoangthong.footballtracker.entity.User;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Tai khoan quan tri la tai khoan van hanh, khong phai nguoi choi (User.isCompetitor).
 * Moi thao tac thi dau (du doan, x2, tao / vao phong, ghim huy hieu) phai di qua day.
 */
final class Competitors {

    private Competitors() {
    }

    static void require(User user) {
        if (!user.isCompetitor()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "admin_cannot_compete");
        }
    }
}
