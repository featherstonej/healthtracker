package com.healthtracker.security;

public record AuthenticatedUser(
        Long userId,
        String email
) {
}
