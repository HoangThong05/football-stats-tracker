package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.config.SecurityConfig;
import com.hoangthong.footballtracker.config.WebCorsConfig;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.JwtService;
import com.hoangthong.footballtracker.service.AdminService;
import com.hoangthong.footballtracker.service.ForumService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Quyen cua luong bao cao bai: khach khong gui duoc, nguoi dung gui duoc, chi admin xem hang doi. */
@WebMvcTest(controllers = {ForumController.class, AdminController.class})
@Import({SecurityConfig.class, WebCorsConfig.class, JwtAuthFilter.class, JwtService.class,
        com.hoangthong.footballtracker.service.WriteRateLimiter.class,
        com.hoangthong.footballtracker.service.RateLimiterService.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-key-phai-dai-toi-thieu-32-ky-tu!!",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origin=http://localhost:5173"
})
class ForumReportSecurityTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JwtService jwtService;
    @MockBean
    private com.hoangthong.footballtracker.service.LegalService legalService;
    @MockBean
    private com.hoangthong.footballtracker.service.MaintenanceService maintenanceService;
    @MockBean
    private AdminService adminService;
    @MockBean
    private ForumService forumService;
    @MockBean
    private UserRepository userRepository;

    private String token(String email, Role role) {
        User u = new User(email, "hash");
        ReflectionTestUtils.setField(u, "id", 42L);
        u.setRole(role);
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(u));
        return "Bearer " + jwtService.generateToken(42L, email, role.name(), u.getTokenVersion());
    }

    @Test
    void khach_khong_gui_duoc_bao_cao() throws Exception {
        mockMvc.perform(post("/api/forum/posts/7/report")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"spam\"}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(forumService);
    }

    @Test
    void nguoi_dung_gui_duoc_kem_ly_do_nhung_khong_xem_duoc_hang_doi() throws Exception {
        String token = token("binh@example.com", Role.USER);
        mockMvc.perform(post("/api/forum/posts/7/report").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"spam\"}"))
                .andExpect(status().is2xxSuccessful());
        verify(forumService).report("binh@example.com", 7L, "spam");
        mockMvc.perform(get("/api/admin/reports").header("Authorization", token))
                .andExpect(status().isForbidden());
    }

    @Test
    void admin_xem_duoc_hang_doi() throws Exception {
        mockMvc.perform(get("/api/admin/reports").header("Authorization", token("admin@example.com", Role.ADMIN)))
                .andExpect(status().isOk());
        verify(adminService).reportedPosts();
    }
}
