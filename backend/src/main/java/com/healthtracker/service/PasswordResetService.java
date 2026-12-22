package com.healthtracker.service;

import com.healthtracker.config.AppProperties;
import com.healthtracker.entity.PasswordResetToken;
import com.healthtracker.entity.User;
import com.healthtracker.exception.BadRequestException;
import com.healthtracker.repository.PasswordResetTokenRepository;
import com.healthtracker.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int TOKEN_BYTE_LENGTH = 32;
    private static final String INVALID_OR_EXPIRED_MESSAGE =
            "This password reset link is invalid or has expired. Please request a new one.";

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordResetEmailService passwordResetEmailService;
    private final AppProperties appProperties;

    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            PasswordEncoder passwordEncoder,
            PasswordResetEmailService passwordResetEmailService,
            AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordResetEmailService = passwordResetEmailService;
        this.appProperties = appProperties;
    }

    @Transactional
    public void requestPasswordReset(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank()) {
            return;
        }
        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);
        Optional<User> optionalUser = userRepository.findByEmailIgnoreCase(normalizedEmail);
        if (optionalUser.isEmpty()) {
            return;
        }

        User user = optionalUser.get();
        Long userId = user.getId();
        String userEmail = user.getEmail();
        String firstName = user.getFirstName();

        AppProperties.PasswordReset config = appProperties.getPasswordReset();
        int expirationMinutes = config.getExpirationMinutes();
        int maxRequestsPerWindow = config.getMaxRequestsPerWindow();
        int rateLimitWindowMinutes = config.getRateLimitWindowMinutes();

        Instant now = Instant.now();
        Instant windowStart = now.minus(rateLimitWindowMinutes, ChronoUnit.MINUTES);
        long recentRequests = passwordResetTokenRepository.countByUserIdAndCreatedAtAfter(userId, windowStart);
        if (recentRequests >= maxRequestsPerWindow) {
            log.warn(
                    "Password reset rate limit exceeded for user id={} ({} requests in last {} min)",
                    userId,
                    recentRequests,
                    rateLimitWindowMinutes
            );
            return;
        }

        passwordResetTokenRepository.invalidateActiveTokensForUser(userId, now);

        String rawToken = generateRawToken();
        String tokenHash = hashToken(rawToken);

        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setUser(userRepository.getReferenceById(userId));
        resetToken.setTokenHash(tokenHash);
        resetToken.setExpiresAt(now.plus(expirationMinutes, ChronoUnit.MINUTES));
        resetToken.setCreatedAt(now);
        passwordResetTokenRepository.save(resetToken);

        String baseUrl = appProperties.getBaseUrl() != null
                ? appProperties.getBaseUrl().trim().replaceAll("/+$", "")
                : "";
        String resetUrl = baseUrl + "/reset-password?token=" + rawToken;

        passwordResetEmailService.sendPasswordResetEmail(userEmail, firstName, resetUrl, expirationMinutes);
    }

    @Transactional(readOnly = true)
    public boolean isTokenValid(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        String tokenHash = hashToken(rawToken.trim());
        Instant now = Instant.now();
        return passwordResetTokenRepository.findByTokenHash(tokenHash)
                .map(token -> token.getUsedAt() == null && token.getExpiresAt().isAfter(now))
                .orElse(false);
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new BadRequestException(INVALID_OR_EXPIRED_MESSAGE);
        }

        Instant now = Instant.now();
        String tokenHash = hashToken(rawToken.trim());
        PasswordResetToken token = passwordResetTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadRequestException(INVALID_OR_EXPIRED_MESSAGE));

        if (token.getUsedAt() != null || !token.getExpiresAt().isAfter(now)) {
            throw new BadRequestException(INVALID_OR_EXPIRED_MESSAGE);
        }

        User user = token.getUser();
        Long userId = user.getId();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        token.setUsedAt(now);
        passwordResetTokenRepository.save(token);
        passwordResetTokenRepository.invalidateActiveTokensForUser(userId, now);
    }

    public static String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm not available", ex);
        }
    }

    private static String generateRawToken() {
        byte[] bytes = new byte[TOKEN_BYTE_LENGTH];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
