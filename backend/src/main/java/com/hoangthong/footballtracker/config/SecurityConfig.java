package com.hoangthong.footballtracker.config;

import com.hoangthong.footballtracker.security.JwtAuthFilter;
import com.hoangthong.footballtracker.security.LegalGateFilter;
import com.hoangthong.footballtracker.security.MaintenanceGateFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfigurationSource;

/**
 * API stateless dung JWT: khong session, khong CSRF (khong dung cookie de xac thuc).
 * Cac endpoint doc du lieu bong da la cong khai; /api/favorites yeu cau da dang nhap.
 */
@Configuration
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final MaintenanceGateFilter maintenanceGateFilter;
    private final LegalGateFilter legalGateFilter;
    private final CorsConfigurationSource corsConfigurationSource;

    public SecurityConfig(JwtAuthFilter jwtAuthFilter, MaintenanceGateFilter maintenanceGateFilter,
                          LegalGateFilter legalGateFilter,
                          CorsConfigurationSource corsConfigurationSource) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.maintenanceGateFilter = maintenanceGateFilter;
        this.legalGateFilter = legalGateFilter;
        this.corsConfigurationSource = corsConfigurationSource;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource))
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // "/error": noi Spring forward request toi khi mot controller nem
                        // ResponseStatusException (vd sai mat khau -> 401). Neu khong permitAll o day,
                        // request forward se bi chinh Security chan lai (chua dang nhap) -> tra ve
                        // 403 rong thay vi ma loi that su (401 kem thong bao).
                        .requestMatchers("/error").permitAll()
                        // PHAI dung TRUOC dong /api/auth/** duoi day: Spring lay luat khop
                        // dau tien, dat sau thi permitAll nuot mat va principal se la null.
                        .requestMatchers("/api/auth/change-password", "/api/auth/display-name",
                                "/api/auth/avatar", "/api/auth/cover", "/api/auth/legal/accept").authenticated()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/api/standings/**", "/api/matches/**", "/api/teams/**", "/api/scorers/**",
                                "/api/users/*/profile", "/api/maintenance").permitAll()
                        // Doc dien dan la cong khai; moi thao tac GHI roi vao anyRequest().authenticated()
                        .requestMatchers(org.springframework.http.HttpMethod.GET,
                                "/api/forum/posts", "/api/forum/posts/*", "/api/forum/unread").permitAll()
                        // Xem lich du doan + BXH du doan la cong khai; GUI du doan (POST /api/predictions)
                        // va xem lich su ca nhan (/api/predictions/mine) van roi vao anyRequest().authenticated().
                        .requestMatchers("/api/predictions/matches/**", "/api/predictions/leaderboard",
                                "/api/predictions/leaderboard/period").permitAll()
                        .requestMatchers("/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                // SAU jwtAuthFilter: luc nay da biet nguoi goi co phai ADMIN khong, de khi
                // bao tri chi chan nguoi thuong (503) va cho admin qua.
                .addFilterAfter(maintenanceGateFilter, JwtAuthFilter.class)
                // SAU bao tri: dang bao tri van tra 503 nhu cu
                .addFilterAfter(legalGateFilter, MaintenanceGateFilter.class);

        return http.build();
    }
}
