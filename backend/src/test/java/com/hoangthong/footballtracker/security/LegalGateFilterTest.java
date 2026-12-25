package com.hoangthong.footballtracker.security;

import com.hoangthong.footballtracker.service.LegalService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Quet MOI endpoint ghi that trong controller: endpoint moi ma quen can nhac se lam test nay hong. */
class LegalGateFilterTest {

    private final LegalService legal = mock(LegalService.class);
    private final LegalGateFilter filter = new LegalGateFilter(legal);

    @AfterEach
    void don() {
        SecurityContextHolder.clearContext();
    }

    private int call(String method, String path) throws Exception {
        MockHttpServletResponse res = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest(method, path), res, new MockFilterChain());
        return res.getStatus();
    }

    private void dangNhap(boolean daXacNhan) {
        when(legal.isRequired()).thenReturn(true);
        when(legal.isSatisfied("a@x.co")).thenReturn(daXacNhan);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("a@x.co", null, List.of()));
    }

    private static Set<String> writeEndpoints() throws Exception {
        var scan = new ClassPathScanningCandidateComponentProvider(false);
        scan.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        Set<String> out = new TreeSet<>();
        for (var bean : scan.findCandidateComponents("com.hoangthong.footballtracker.controller")) {
            Class<?> c = Class.forName(bean.getBeanClassName());
            RequestMapping root = AnnotatedElementUtils.findMergedAnnotation(c, RequestMapping.class);
            for (Method m : c.getDeclaredMethods()) {
                RequestMapping map = AnnotatedElementUtils.findMergedAnnotation(m, RequestMapping.class);
                if (map == null) continue;
                String sub = map.path().length == 0 ? "" : map.path()[0];
                String path = ((root == null || root.path().length == 0 ? "" : root.path()[0]) + sub).replaceAll("\\{[^}]+}", "7");
                for (RequestMethod verb : map.method()) {
                    if (verb != RequestMethod.GET) out.add(verb + " " + path);
                }
            }
        }
        return out;
    }

    @Test
    void chua_xac_nhan_thi_moi_thao_tac_ghi_thong_thuong_deu_bi_chan() throws Exception {
        dangNhap(false);
        Set<String> chan = new TreeSet<>();
        Set<String> qua = new TreeSet<>();
        for (String e : writeEndpoints()) {
            String[] p = e.split(" ");
            if (p[1].startsWith("/api/admin/")) {
                assertThat(call(p[0], p[1])).as(e).isEqualTo(200);
                continue;
            }
            (call(p[0], p[1]) == 403 ? chan : qua).add(e);
        }
        assertThat(chan).containsExactlyInAnyOrder(
                "POST /api/auth/display-name", "POST /api/favorites",
                "POST /api/forum/posts", "PUT /api/forum/posts/7", "PUT /api/forum/comments/7",
                "POST /api/forum/posts/7/comments", "POST /api/forum/posts/7/react", "POST /api/forum/comments/7/react",
                "POST /api/friends/7", "POST /api/friends/7/accept",
                "POST /api/leagues", "POST /api/leagues/join", "POST /api/leagues/7/messages",
                "POST /api/messages/7", "POST /api/messages/react/7", "POST /api/messages/pin/7",
                "POST /api/messages/conversation/7/pin", "POST /api/messages/conversation/7/mute",
                "POST /api/predictions", "POST /api/predictions/double", "POST /api/predictions/badges/featured", "POST /api/push/subscribe");
        assertThat(qua).containsExactlyInAnyOrder(
                "POST /api/auth/register", "POST /api/auth/register/start", "POST /api/auth/register/verify",
                "POST /api/auth/login", "POST /api/auth/google", "POST /api/auth/forgot-password",
                "POST /api/auth/reset-password", "POST /api/auth/recover-with-google", "POST /api/auth/change-password",
                "POST /api/auth/legal/accept",
                "POST /api/auth/avatar", "POST /api/auth/cover", // AuthController tu kiem: chi duoc GO anh
                "DELETE /api/favorites/7", "DELETE /api/forum/posts/7", "DELETE /api/forum/comments/7",
                "DELETE /api/friends/7", "DELETE /api/leagues/7", "DELETE /api/leagues/7/leave",
                "DELETE /api/messages/conversation/7", "POST /api/messages/recall/7",
                "POST /api/forum/posts/7/report", "POST /api/push/unsubscribe",
                "POST /api/presence/ping", "PUT /api/presence/settings");
    }

    @Test
    void doc_luon_duoc_phep_va_loi_co_ma_ro_rang() throws Exception {
        dangNhap(false);
        assertThat(call("GET", "/api/predictions/mine")).isEqualTo(200);
        MockHttpServletResponse res = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest("POST", "/api/predictions"), res, new MockFilterChain());
        assertThat(res.getContentAsString()).isEqualTo("{\"message\":\"legal_confirmation_required\"}");
    }

    @Test
    void da_xac_nhan_hoac_tinh_nang_tat_hoac_khach_thi_khong_chan() throws Exception {
        assertThat(call("POST", "/api/predictions")).isEqualTo(200); // tat
        dangNhap(true);
        assertThat(call("POST", "/api/predictions")).isEqualTo(200);
        SecurityContextHolder.clearContext();
        assertThat(call("POST", "/api/predictions")).isEqualTo(200); // khach: SecurityConfig tu choi
    }
}
