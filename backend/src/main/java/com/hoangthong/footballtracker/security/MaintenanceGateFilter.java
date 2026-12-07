package com.hoangthong.footballtracker.security;

import com.hoangthong.footballtracker.service.MaintenanceService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Chan THAT SU khi dang BAO TRI.
 *
 * Bat bao tri thi moi request cua nguoi KHONG phai admin bi tu choi (503), tru vai duong
 * luon mo (hoi trang thai bao tri, dang nhap, trang loi, preflight CORS). Nho vay app that
 * su khong dung duoc - khong chi la man hinh phu o frontend co the lach qua. Admin van vao
 * binh thuong de kiem tra / tat bao tri.
 *
 * Phai chay SAU {@link JwtAuthFilter} de biet nguoi goi co phai ADMIN hay khong.
 */
@Component
public class MaintenanceGateFilter extends OncePerRequestFilter {

    private final MaintenanceService maintenance;

    public MaintenanceGateFilter(MaintenanceService maintenance) {
        this.maintenance = maintenance;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        if (!maintenance.isEnabled() || isAllowed(request)) {
            chain.doFilter(request, response);
            return;
        }

        // Dang bao tri + khong phai duong luon mo + khong phai admin -> tu choi.
        // 503 kem co de frontend nhan ra ngay la "dang bao tri" chu khong phai loi thuong.
        response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
        response.setHeader("X-Maintenance", "true");
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"maintenance\":true}");
    }

    private boolean isAllowed(HttpServletRequest request) {
        // Preflight CORS khong kem token -> phai cho qua de trinh duyet con goi that.
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String path = request.getRequestURI();
        // Luon mo: trang thai bao tri (frontend hien man bao tri), dang nhap (admin con vao
        // duoc), trang loi noi bo. /api/auth/** cung gom endpoint UptimeRobot dang theo doi.
        if (path.equals("/api/maintenance")
                || path.startsWith("/api/auth/")
                || path.equals("/error")) {
            return true;
        }
        return isAdmin();
    }

    private boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated()
                && auth.getAuthorities().stream()
                        .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
