package com.hoangthong.footballtracker.service;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Mot chinh sach email cho moi duong xac thuc (G3): LOWER(TRIM(email)), dung voi index UNIQUE (lower(email)).
 *
 * Khong bo dau cham Gmail, khong cat phan "+..." - do la dia chi khac nhau theo chuan, va OTP da chung minh hop thu.
 */
public final class EmailAddresses {

    public static final int MAX_LENGTH = 254;

    /*
     * Dinh dang toi thieu: co phan truoc @, co ten mien, VA ten mien phai co dau cham. <input type="email"> cua trinh
     * duyet cho qua "a@gmail-cn" (dia chi noi bo) - Google/Gmail khong co dia chi nhu vay.
     */
    private static final Pattern PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@.]+(\\.[^\\s@.]+)+$");

    private EmailAddresses() {
    }

    /** null -> "" de goi noi nao cung an toan. */
    public static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    public static boolean isValid(String normalized) {
        return normalized.length() <= MAX_LENGTH && PATTERN.matcher(normalized).matches();
    }

    /** Ghi log khong lo dia chi day du: "a***@gmail.com". */
    public static String mask(String email) {
        if (email == null) return "?";
        int at = email.indexOf('@');
        if (at <= 0) return "***";
        return email.charAt(0) + "***" + email.substring(at);
    }
}
