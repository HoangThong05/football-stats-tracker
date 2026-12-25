package com.hoangthong.footballtracker.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Date;
import java.util.HexFormat;
import java.util.Objects;

/**
 * Sinh va xac thuc JWT. Token chua email cua user o claim "sub" va ma tai khoan o claim "uid".
 * Secret phai dai toi thieu 32 byte (HS256 can khoa >= 256 bit). Khong dat du thi app KHONG khoi dong duoc:
 * thieu khoa ma van chay (bang khoa du phong hay khoa tu sinh) deu te hon la dung han.
 */
@Component
public class JwtService {

    private static final int MIN_SECRET_BYTES = 32;

    /**
     * SHA-256 cua khoa du phong tung nam trong application.properties. No con trong lich su Git nen coi nhu da lo:
     * du co ai dat dung chuoi do vao JWT_SECRET thi cung khong nhan.
     */
    private static final String LEAKED_SECRET_SHA256 = "5e7c393a51cf4144b2e04782ef6242f4895e3d35053f7bd68fa8d0f42bb5e6e1";

    private final SecretKey key;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs) {
        this.key = Keys.hmacShaKeyFor(requireStrong(secret));
        this.expirationMs = expirationMs;
    }

    /** Loi chi noi ten bien va dieu con thieu, khong bao gio in gia tri. */
    private static byte[] requireStrong(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("Chua dat bien moi truong JWT_SECRET (chuoi ngau nhien, it nhat 32 ky tu).");
        }
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("JWT_SECRET qua ngan: can it nhat " + MIN_SECRET_BYTES + " ky tu.");
        }
        if (LEAKED_SECRET_SHA256.equals(sha256(bytes))) {
            throw new IllegalStateException("JWT_SECRET dang la gia tri tung cong khai trong ma nguon. Hay dat chuoi ngau nhien khac.");
        }
        return bytes;
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // moi JVM deu co SHA-256
        }
    }

    /** Ten claim chua doi token. Doc bang {@link #tokenVersionOf(Claims)}. */
    private static final String CLAIM_TOKEN_VERSION = "tv";

    /** Phien nay dang nhap bang nut Google hay bang mat khau. */
    private static final String CLAIM_VIA_GOOGLE = "g";

    /** Ma tai khoan, khong bao gio doi. Doc bang {@link #userIdOf(Claims)}. */
    private static final String CLAIM_USER_ID = "uid";

    public String generateToken(Long userId, String email, String role, int tokenVersion) {
        return generateToken(userId, email, role, tokenVersion, false);
    }

    public String generateToken(Long userId, String email, String role, int tokenVersion, boolean viaGoogle) {
        Objects.requireNonNull(userId, "userId");
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(email)
                .claim(CLAIM_USER_ID, userId)
                .claim("role", role)
                .claim(CLAIM_TOKEN_VERSION, tokenVersion)
                .claim(CLAIM_VIA_GOOGLE, viaGoogle)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusMillis(expirationMs)))
                .signWith(key)
                .compact();
    }

    /**
     * Tra ve toan bo claims (email o subject, role o claim "role") neu token hop le;
     * nem ngoai le neu het han/sai chu ky.
     */
    /**
     * Doi token ghi trong claim.
     *
     * Khong co claim "tv" -> tra 0, khop voi tokenVersion mac dinh cua user.
     */
    public static int tokenVersionOf(Claims claims) {
        Integer version = claims.get(CLAIM_TOKEN_VERSION, Integer.class);
        return version == null ? 0 : version;
    }

    /** null = token phat truoc khi co claim "uid": khong biet thuoc tai khoan nao nen JwtAuthFilter tu choi. */
    public static Long userIdOf(Claims claims) {
        return claims.get(CLAIM_USER_ID, Long.class);
    }

    /** null (token doi cu) = khong phai phien Google. */
    public static boolean viaGoogle(Claims claims) {
        return Boolean.TRUE.equals(claims.get(CLAIM_VIA_GOOGLE, Boolean.class));
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
