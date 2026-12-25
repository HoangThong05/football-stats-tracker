package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.config.SecurityConfig;
import com.hoangthong.footballtracker.config.WebCorsConfig;
import com.hoangthong.footballtracker.dto.UserSummaryDto;
import com.hoangthong.footballtracker.entity.Role;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.JwtService;
import com.hoangthong.footballtracker.service.AdminService;
import com.hoangthong.footballtracker.service.StandingsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiem thu PHAN QUYEN that su di qua chuoi filter bao mat:
 * token duoc sinh boi JwtService that, gui qua header Authorization nhu frontend lam.
 */
@WebMvcTest(controllers = {AdminController.class, StandingsController.class})
@Import({SecurityConfig.class, WebCorsConfig.class, JwtAuthFilter.class, JwtService.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-key-phai-dai-toi-thieu-32-ky-tu!!",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origin=http://localhost:5173"
})
class AdminSecurityTest {

    private static final Long ID = 42L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    // LegalGateFilter can bean nay
    @MockBean
    private com.hoangthong.footballtracker.service.LegalService legalService;

    @MockBean
    private AdminService adminService;

    @MockBean
    private com.hoangthong.footballtracker.service.MaintenanceService maintenanceService;

    @MockBean
    private StandingsService standingsService;

    /*
     * JwtAuthFilter tra database moi request de biet tai khoan con hoat dong khong va
     * vai tro HIEN TAI la gi - khong tin vao noi dung token nua. Nen test nao gui token
     * cung phai co san nguoi dung tuong ung trong repository gia lap nay.
     */
    @MockBean
    private UserRepository userRepository;

    private void coNguoiDung(String email, Role role, boolean enabled) {
        User u = new User(email, "hash");
        org.springframework.test.util.ReflectionTestUtils.setField(u, "id", ID);
        u.setRole(role);
        u.setEnabled(enabled);
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(u));
    }

    @Test
    void chua_dang_nhap_thi_khong_vao_duoc_api_admin() throws Exception {
        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isForbidden());
    }

    @Test
    void user_thuong_goi_api_admin_thi_bi_chan_403() throws Exception {
        coNguoiDung("an@example.com", Role.USER, true);
        String tokenUser = jwtService.generateToken(ID, "an@example.com", "USER", 0);

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenUser))
                .andExpect(status().isForbidden());
    }

    /** Token con han nhung tai khoan da bi khoa -> phai bi chan ngay, khong doi het han. */
    @Test
    void tai_khoan_bi_khoa_thi_token_cu_cung_khong_dung_duoc() throws Exception {
        coNguoiDung("admin@example.com", Role.ADMIN, false);
        String token = jwtService.generateToken(ID, "admin@example.com", "ADMIN", 0);

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    /** Vai tro lay tu DB, khong tu token -> thu quyen la co hieu luc ngay lap tuc. */
    @Test
    void token_ghi_ADMIN_nhung_DB_da_ha_xuong_USER_thi_bi_chan() throws Exception {
        coNguoiDung("cuu-admin@example.com", Role.USER, true);
        String tokenCu = jwtService.generateToken(ID, "cuu-admin@example.com", "ADMIN", 0);

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenCu))
                .andExpect(status().isForbidden());
    }

    /**
     * Doi mat khau xong thi token phat truoc do phai chet ngay.
     *
     * Day moi la phan lam cho viec doi mat khau co y nghia: khong co no thi ke da trom
     * duoc token van dung tiep den khi token het han, dung luc nan nhan tuong minh vua
     * khoa cua lai.
     */
    @Test
    void doi_mat_khau_xong_thi_token_phat_truoc_do_het_hieu_luc() throws Exception {
        User u = new User("admin@example.com", "hash");
        org.springframework.test.util.ReflectionTestUtils.setField(u, "id", ID);
        u.setRole(Role.ADMIN);
        u.setEnabled(true);
        String tokenCu = jwtService.generateToken(ID, "admin@example.com", "ADMIN", u.getTokenVersion());

        // Token con dung truoc khi doi mat khau
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(u));
        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenCu))
                .andExpect(status().isOk());

        u.bumpTokenVersion();

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenCu))
                .andExpect(status().isForbidden());
    }

    /**
     * Tai khoan cu da xoa, nguoi khac (hoac chinh nguoi do) dang ky lai cung email: token cu con han, dung doi token,
     * nhung thuoc ma tai khoan khac -> khong duoc vao.
     */
    @Test
    void token_cua_tai_khoan_da_xoa_khong_vao_duoc_tai_khoan_moi_cung_email() throws Exception {
        coNguoiDung("admin@example.com", Role.ADMIN, true); // tai khoan moi, ma = ID
        String cuaTaiKhoanCu = jwtService.generateToken(ID - 1, "admin@example.com", "ADMIN", 0);
        String cuaTaiKhoanMoi = jwtService.generateToken(ID, "admin@example.com", "ADMIN", 0);

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + cuaTaiKhoanCu))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + cuaTaiKhoanMoi))
                .andExpect(status().isOk());
    }

    /** Email khong con trong database (tai khoan da xoa) -> tu choi, ke ca khi ma tai khoan van con dong an danh. */
    @Test
    void token_cua_tai_khoan_da_xoa_thi_bi_tu_choi() throws Exception {
        String token = jwtService.generateToken(ID, "admin@example.com", "ADMIN", 0);

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    /** Token phat truoc khi co claim "uid", hoac claim sai kieu -> tu choi, nguoi dung dang nhap lai mot lan. */
    @Test
    void token_khong_co_ma_tai_khoan_hop_le_thi_bi_tu_choi() throws Exception {
        coNguoiDung("admin@example.com", Role.ADMIN, true);
        for (Object uid : new Object[]{null, "42", "abc", 42.5}) {
            String token = io.jsonwebtoken.Jwts.builder()
                    .subject("admin@example.com")
                    .claim("role", "ADMIN")
                    .claim("tv", 0)
                    .claim("uid", uid)
                    .expiration(new java.util.Date(System.currentTimeMillis() + 3600_000))
                    .signWith(io.jsonwebtoken.security.Keys.hmacShaKeyFor(
                            "test-secret-key-phai-dai-toi-thieu-32-ky-tu!!".getBytes(java.nio.charset.StandardCharsets.UTF_8)))
                    .compact();

            mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void admin_goi_api_admin_thi_duoc_phep_va_thay_danh_sach() throws Exception {
        coNguoiDung("admin@example.com", Role.ADMIN, true);
        when(adminService.listUsers()).thenReturn(List.of(
                new UserSummaryDto(1, "an@example.com", "USER", "2026-07-09T00:00:00Z", true),
                new UserSummaryDto(2, "admin@example.com", "ADMIN", "2026-07-09T00:00:00Z", true)));

        String tokenAdmin = jwtService.generateToken(ID, "admin@example.com", "ADMIN", 0);

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[1].role").value("ADMIN"));
    }

    /**
     * Preflight cho PATCH phai duoc chap nhan.
     *
     * Bo sot PATCH trong danh sach phuong thuc cua CORS tung lam vo hai nut doi vai tro
     * va khoa tai khoan: trinh duyet chan ngay o buoc preflight, request khong bao gio
     * toi backend, va thong bao loi chi noi ve CORS chu khong chi ra thieu phuong thuc nao.
     */
    @Test
    void preflight_PATCH_tu_frontend_duoc_chap_nhan() throws Exception {
        mockMvc.perform(options("/api/admin/users/1/enabled")
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PATCH"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Methods", containsString("PATCH")));
    }

    @Test
    void token_hong_thi_bi_coi_nhu_chua_dang_nhap() throws Exception {
        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer token-bay-ba"))
                .andExpect(status().isForbidden());
    }

    @Test
    void api_cong_khai_van_goi_duoc_khi_chua_dang_nhap() throws Exception {
        when(standingsService.getStandings("PL", null))
                .thenReturn(new StandingsService.Result(List.of(), null, null, java.time.Instant.now()));

        mockMvc.perform(get("/api/standings/PL"))
                .andExpect(status().isOk());
    }

    /** S-01: khong duong nao ngoai token do chinh may chu ky, con han, moi vao duoc trang quan tri. */
    @Test
    void token_het_han_hoac_ky_bang_khoa_khac_thi_khong_vao_duoc_admin() throws Exception {
        coNguoiDung("admin@example.com", Role.ADMIN, true);
        String hetHan = new JwtService("test-secret-key-phai-dai-toi-thieu-32-ky-tu!!", -1000)
                .generateToken(ID, "admin@example.com", "ADMIN", 0);
        String khoaKhac = new JwtService("mot-khoa-khac-cung-dai-hon-32-ky-tu-nhe!!", 60_000)
                .generateToken(ID, "admin@example.com", "ADMIN", 0);

        for (String token : List.of(hetHan, khoaKhac)) {
            mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                    .andExpect(status().isForbidden());
        }
    }
}
