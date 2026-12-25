package com.hoangthong.footballtracker.security;

import com.hoangthong.footballtracker.service.LegalService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.regex.Pattern;

/**
 * Tai khoan chua xac nhan Dieu khoan / 18+ thi khong dung duoc cac thao tac GHI thong thuong (403).
 *
 * Chan MAC DINH: endpoint ghi moi tu dong bi chan, chi danh sach duoi day duoc di qua. Doc luon duoc phep.
 */
@Component
public class LegalGateFilter extends OncePerRequestFilter {

    /**
     * Van dung duoc khi chua xac nhan: bao cao vi pham, thu hoi tin nhan, tat thong bao day, an trang thai hoat dong va
     * nhip "dang hoat dong" chay nen (chan nhip nay chi sinh loi 403 lap lai).
     */
    private static final Pattern ALLOWED = Pattern.compile("/api/forum/posts/\\d+/report|/api/messages/recall/\\d+"
            + "|/api/push/unsubscribe|/api/presence/(ping|settings)");

    private final LegalService legal;

    public LegalGateFilter(LegalService legal) {
        this.legal = legal;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request, @NonNull HttpServletResponse response,
                                    @NonNull FilterChain chain) throws ServletException, IOException {
        if (!legal.isRequired() || isAllowed(request)) {
            chain.doFilter(request, response);
            return;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        // Chua dang nhap: de SecurityConfig tu choi nhu cu
        if (auth == null || auth instanceof AnonymousAuthenticationToken || legal.isSatisfied(auth.getName())) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"message\":\"legal_confirmation_required\"}");
    }

    private static boolean isAllowed(HttpServletRequest request) {
        String path = request.getRequestURI();
        return switch (request.getMethod()) {
            // DELETE: xoa noi dung cua minh, roi phong, go ban, go yeu thich
            case "GET", "HEAD", "OPTIONS", "DELETE" -> true;
            // Quan tri va bao tri; dang nhap, khoi phuc, doi mat khau, xac nhan. Doi ten hien thi la thao tac ghi thong
            // thuong. Anh dai dien / anh bia: AuthController tu kiem, vi go anh dung chung endpoint voi dat anh.
            default -> path.startsWith("/api/admin/")
                    || (path.startsWith("/api/auth/") && !path.equals("/api/auth/display-name"))
                    || ALLOWED.matcher(path).matches();
        };
    }
}
