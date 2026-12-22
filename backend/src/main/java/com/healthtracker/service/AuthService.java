package com.healthtracker.service;

import com.healthtracker.dto.LoginRequest;
import com.healthtracker.dto.RegisterRequest;
import com.healthtracker.dto.UserResponse;
import com.healthtracker.entity.BloodType;
import com.healthtracker.entity.User;
import com.healthtracker.exception.BadRequestException;
import com.healthtracker.exception.ConflictException;
import com.healthtracker.exception.UnauthorizedException;
import com.healthtracker.repository.BloodTypeRepository;
import com.healthtracker.repository.UserRepository;
import com.healthtracker.security.JwtService;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final BloodTypeRepository bloodTypeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            BloodTypeRepository bloodTypeRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.bloodTypeRepository = bloodTypeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResult register(RegisterRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists");
        }

        BloodType bloodType = null;
        if (request.bloodTypeId() != null) {
            bloodType = bloodTypeRepository.findById(request.bloodTypeId())
                    .orElseThrow(() -> new BadRequestException("Invalid blood type ID"));
        }

        User user = new User();
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setDateOfBirth(request.dateOfBirth());
        user.setBloodType(bloodType);

        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved.getId(), saved.getEmail());
        return new AuthResult(UserResponse.from(saved), token);
    }

    @Transactional(readOnly = true)
    public AuthResult login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return new AuthResult(UserResponse.from(user), token);
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("User not found"));
        return UserResponse.from(user);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    public record AuthResult(UserResponse user, String token) {
    }
}
