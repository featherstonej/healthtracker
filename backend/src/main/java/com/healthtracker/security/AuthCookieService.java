package com.healthtracker.security;

import com.healthtracker.config.AppProperties;
import java.time.Duration;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

@Component
public class AuthCookieService {

    private final AppProperties appProperties;

    public AuthCookieService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public ResponseCookie createAuthCookie(String token) {
        return ResponseCookie.from(appProperties.getCookie().getName(), token)
                .httpOnly(true)
                .secure(appProperties.getCookie().isSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofMillis(appProperties.getJwt().getExpirationMs()))
                .build();
    }

    public ResponseCookie createClearCookie() {
        return ResponseCookie.from(appProperties.getCookie().getName(), "")
                .httpOnly(true)
                .secure(appProperties.getCookie().isSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(0)
                .build();
    }
}
