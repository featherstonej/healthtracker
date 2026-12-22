package com.healthtracker.controller;

import com.healthtracker.dto.ChangePasswordRequest;
import com.healthtracker.dto.UpdateProfileRequest;
import com.healthtracker.dto.UserResponse;
import com.healthtracker.security.AuthCookieService;
import com.healthtracker.security.AuthenticatedUser;
import com.healthtracker.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final AuthCookieService authCookieService;

    public UserController(UserService userService, AuthCookieService authCookieService) {
        this.userService = userService;
        this.authCookieService = authCookieService;
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getProfile(@AuthenticationPrincipal AuthenticatedUser principal) {
        return ResponseEntity.ok(userService.getProfile(principal.userId()));
    }

    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateProfile(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        UserService.ProfileUpdateResult result = userService.updateProfile(principal.userId(), request);
        ResponseEntity.BodyBuilder responseBuilder = ResponseEntity.ok();
        if (result.refreshedToken() != null) {
            ResponseCookie cookie = authCookieService.createAuthCookie(result.refreshedToken());
            responseBuilder.header(HttpHeaders.SET_COOKIE, cookie.toString());
        }
        return responseBuilder.body(result.user());
    }

    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        userService.changePassword(principal.userId(), request);
        return ResponseEntity.noContent().build();
    }
}
