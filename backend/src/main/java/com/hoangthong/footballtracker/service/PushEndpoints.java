package com.hoangthong.footballtracker.service;

import java.net.URI;
import java.util.Locale;
import java.util.Set;

/**
 * SR-04: chi cho phep endpoint cua DICH VU DAY THAT cua trinh duyet. Truoc day moi URL https deu duoc luu va may chu
 * goi toi do khi day thong bao -> nguoi dang nhap bat may chu goi toi dia chi tuy y (SSRF mu, da cham toi loopback).
 *
 * Kiem bang java.net.URI (khong so chuoi tho): https, khong user-info, cong mac dinh, ten mien khop CHINH XAC hoac la
 * ten mien con thuc su (co dau cham dung truoc). IP, "localhost", ten mien gia nhu "fcm.googleapis.com.evil.com" hay
 * "x@fcm.googleapis.com" deu bi tu choi.
 */
public final class PushEndpoints {

    public static final int MAX_LENGTH = 1000;

    /** Chrome / Edge / Opera / Samsung (FCM), Firefox (Mozilla autopush), Safari (Apple). */
    private static final Set<String> EXACT_HOSTS = Set.of(
            "fcm.googleapis.com",
            "android.googleapis.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com");

    /** Ten mien con hop le: Edge cu tren Windows (WNS), cac cum cua Apple / Mozilla. */
    private static final Set<String> HOST_SUFFIXES = Set.of(
            ".notify.windows.com",
            ".push.apple.com",
            ".push.services.mozilla.com");

    private PushEndpoints() {
    }

    public static boolean isAllowed(String endpoint) {
        if (endpoint == null || endpoint.isBlank() || endpoint.length() > MAX_LENGTH) return false;
        URI uri;
        try {
            uri = new URI(endpoint);
        } catch (Exception e) {
            return false;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getRawUserInfo() != null) return false;
        if (uri.getPort() != -1 && uri.getPort() != 443) return false;
        String host = uri.getHost(); // null khi co ky tu ngoai ASCII hoac dang sai
        if (host == null || host.isEmpty()) return false;
        host = host.toLowerCase(Locale.ROOT);
        if (EXACT_HOSTS.contains(host)) return true;
        for (String suffix : HOST_SUFFIXES) {
            if (host.endsWith(suffix) && host.length() > suffix.length()) return true;
        }
        return false;
    }
}
