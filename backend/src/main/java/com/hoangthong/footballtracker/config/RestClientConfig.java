package com.hoangthong.footballtracker.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * Tao san RestClient da gan s[san base-url va API key cho football-data.org.
 * Nho vay o cac noi khac khong can lap lai header nay.
 */
@Configuration
public class RestClientConfig {

    @Bean
    public RestClient footballDataRestClient(
            @Value("${football-data.base-url}") String baseUrl,
            @Value("${football-data.api-key}") String apiKey) {
        // Nguon treo thi job ti so khong duoc treo theo. Ket noi toi da 5 s: cua so 65 s cua JdbcUpstreamQuota dua vao con so nay.
        // Doc 25 s: khi sap het luot, nguon co the giu cham phan hoi 10-15 s.
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(25));
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .defaultHeader("X-Auth-Token", apiKey)
                .build();
    }
}
