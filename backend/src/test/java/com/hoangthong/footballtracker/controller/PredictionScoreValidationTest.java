package com.hoangthong.footballtracker.controller;

import com.hoangthong.footballtracker.config.SecurityConfig;
import com.hoangthong.footballtracker.config.WebCorsConfig;
import com.hoangthong.footballtracker.entity.MatchFixture;
import com.hoangthong.footballtracker.entity.Prediction;
import com.hoangthong.footballtracker.entity.User;
import com.hoangthong.footballtracker.repository.MatchFixtureRepository;
import com.hoangthong.footballtracker.repository.PredictionRepository;
import com.hoangthong.footballtracker.repository.UserRepository;
import com.hoangthong.footballtracker.repository.WeeklyChampionRepository;
import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.JwtService;
import com.hoangthong.footballtracker.service.BadgeService;
import com.hoangthong.footballtracker.service.MaintenanceService;
import com.hoangthong.footballtracker.service.PredictionService;
import com.hoangthong.footballtracker.service.RateLimiterService;
import com.hoangthong.footballtracker.service.WriteRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * F-68: ti so sai kieu phai bi tu choi 400 va KHONG duoc luu.
 *
 * Gui JSON THO qua dung duong that (bo loc bao mat -> Jackson -> controller -> PredictionService that), chi gia lap
 * tang database. Goi thang service bang so int thi khong bao gio thay loi nay: Jackson da ep kieu truoc do roi.
 */
@WebMvcTest(controllers = PredictionController.class)
@Import({SecurityConfig.class, WebCorsConfig.class, JwtAuthFilter.class, JwtService.class,
        PredictionService.class, WriteRateLimiter.class, RateLimiterService.class})
@TestPropertySource(properties = {
        "app.jwt.secret=test-secret-key-phai-dai-toi-thieu-32-ky-tu!!",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origin=http://localhost:5173"
})
class PredictionScoreValidationTest {

    private static final String EMAIL = "an@example.com";
    private static final long MATCH_ID = 7;

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JwtService jwtService;

    // LegalGateFilter can bean nay
    @MockBean
    private com.hoangthong.footballtracker.service.LegalService legalService;

    @MockBean
    private MaintenanceService maintenanceService;
    @MockBean
    private BadgeService badgeService;
    @MockBean
    private MatchFixtureRepository matchRepository;
    @MockBean
    private PredictionRepository predictionRepository;
    @MockBean
    private UserRepository userRepository;
    @MockBean
    private WeeklyChampionRepository championRepository;

    private User user;
    private MatchFixture match;

    @BeforeEach
    void setUp() {
        user = org.mockito.Mockito.spy(new User(EMAIL, "hash"));
        when(user.getId()).thenReturn(1L);
        match = new MatchFixture(MATCH_ID);
        match.setUtcDate(Instant.now().plus(2, ChronoUnit.DAYS));
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));
        when(predictionRepository.findByUserIdAndMatchId(anyLong(), anyLong())).thenReturn(Optional.empty());
    }

    private ResultActions send(String json) throws Exception {
        return mockMvc.perform(post("/api/predictions")
                .header("Authorization", "Bearer " + jwtService.generateToken(1L, EMAIL, "USER", 0))
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String body(String home, String away) {
        return "{\"matchId\":" + MATCH_ID + ",\"homeScore\":" + home + ",\"awayScore\":" + away + "}";
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "1.5", "0.5", "99.9", "-0.5", "1.0", "1e1", "1E0",
            "null", "\"\"", "\"  \"", "\"2\"", "\"1.5\"", "\"abc\"",
            "true", "false", "[]", "[1]", "{}", "{\"value\":1}",
            "-1", "100", "2147483648", "-2147483649", "99999999999999999999"})
    void ti_so_sai_bi_tu_choi_400_o_ca_hai_doi_va_khong_luu(String score) throws Exception {
        send(body(score, "1")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Ti so khong hop le"));
        send(body("1", score)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Ti so khong hop le"));

        verify(predictionRepository, never()).save(any());
    }

    @Test
    void thieu_ti_so_hoac_json_hong_thi_400_va_khong_luu() throws Exception {
        send("{\"matchId\":7,\"awayScore\":1}").andExpect(status().isBadRequest());
        send("{\"matchId\":7,\"homeScore\":1}").andExpect(status().isBadRequest());
        send("{\"matchId\":7}").andExpect(status().isBadRequest());
        send(body("NaN", "1")).andExpect(status().isBadRequest());
        send("{\"matchId\":7,\"homeScore\":1,").andExpect(status().isBadRequest());

        verify(predictionRepository, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"1.5", "null", "\"\"", "\"3\"", "100", "-1"})
    void sua_du_doan_bang_ti_so_sai_thi_giu_nguyen_du_doan_cu(String score) throws Exception {
        Prediction existing = new Prediction(user, match, 2, 1);
        when(predictionRepository.findByUserIdAndMatchId(1L, MATCH_ID)).thenReturn(Optional.of(existing));

        send(body(score, "0")).andExpect(status().isBadRequest());
        send(body("0", score)).andExpect(status().isBadRequest());

        assertThat(existing.getPredictedHomeScore()).isEqualTo(2);
        assertThat(existing.getPredictedAwayScore()).isEqualTo(1);
        verify(predictionRepository, never()).save(any());
    }

    @Test
    void ti_so_nguyen_tu_0_den_99_van_luu_nhu_cu() throws Exception {
        send(body("0", "99")).andExpect(status().isNoContent());

        ArgumentCaptor<Prediction> saved = ArgumentCaptor.forClass(Prediction.class);
        verify(predictionRepository).save(saved.capture());
        assertThat(saved.getValue().getPredictedHomeScore()).isZero();
        assertThat(saved.getValue().getPredictedAwayScore()).isEqualTo(99);
    }

    @Test
    void sua_du_doan_hop_le_thi_cap_nhat() throws Exception {
        Prediction existing = new Prediction(user, match, 2, 1);
        when(predictionRepository.findByUserIdAndMatchId(1L, MATCH_ID)).thenReturn(Optional.of(existing));

        send(body("3", "0")).andExpect(status().isNoContent());

        assertThat(existing.getPredictedHomeScore()).isEqualTo(3);
        assertThat(existing.getPredictedAwayScore()).isZero();
    }

    @Test
    void cac_luat_khac_giu_nguyen_khoa_tran_va_bat_buoc_dang_nhap() throws Exception {
        match.setUtcDate(Instant.now().minus(1, ChronoUnit.MINUTES));
        send(body("1", "0")).andExpect(status().isConflict());

        mockMvc.perform(post("/api/predictions").contentType(MediaType.APPLICATION_JSON).content(body("1", "0")))
                .andExpect(status().isForbidden());
        verify(predictionRepository, never()).save(any());
    }
}
