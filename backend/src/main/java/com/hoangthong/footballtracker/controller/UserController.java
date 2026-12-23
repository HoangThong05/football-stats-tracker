package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.dto.PublicProfileDto;
import com.hoangthong.footballtracker.service.PublicProfileService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final PublicProfileService service;

    public UserController(PublicProfileService service) {
        this.service = service;
    }

    /** Ho so cong khai. Mo tu do vi bang xep hang du doan von da la trang cong khai. */
    @GetMapping("/{id}/profile")
    public PublicProfileDto profile(
            @PathVariable long id,
            // Khong bat buoc dang nhap: khach van xem duoc ho so, chi khong co nut ket ban
            @org.springframework.security.core.annotation.AuthenticationPrincipal String viewerEmail) {
        // SR-09: khach chua dang nhap -> Spring Security dat principal la chuoi "anonymousUser" (khong phai null). Tra no nhu
        // mot email thi bi tra cuu nhu tai khoan -> 401. Khach = khong co nguoi xem (khong co nut ket ban), nhu y do ban dau.
        String viewer = viewerEmail == null || "anonymousUser".equals(viewerEmail) ? null : viewerEmail;
        return service.get(id, viewer);
    }
}
