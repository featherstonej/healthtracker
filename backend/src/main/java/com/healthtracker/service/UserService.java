package com.healthtracker.service;

import com.healthtracker.dto.ChangePasswordRequest;
import com.healthtracker.dto.UpdateProfileRequest;
import com.healthtracker.dto.UserResponse;
import com.healthtracker.entity.BloodType;
import com.healthtracker.entity.User;
import com.healthtracker.exception.BadRequestException;
import com.healthtracker.exception.ConflictException;
import com.healthtracker.exception.ResourceNotFoundException;
import com.healthtracker.repository.BloodTypeRepository;
import com.healthtracker.repository.UserRepository;
import com.healthtracker.security.JwtService;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final BloodTypeRepository bloodTypeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public UserService(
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

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return UserResponse.from(user);
    }

    @Transactional
    public ProfileUpdateResult updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, userId)) {
            throw new ConflictException("An account with this email already exists");
        }

        BloodType bloodType = null;
        if (request.bloodTypeId() != null) {
            bloodType = bloodTypeRepository.findById(request.bloodTypeId())
                    .orElseThrow(() -> new BadRequestException("Invalid blood type ID"));
        }

        boolean emailChanged = !normalizedEmail.equals(user.getEmail());

        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(normalizedEmail);
        user.setDateOfBirth(request.dateOfBirth());
        user.setBloodType(bloodType);

        User saved = userRepository.save(user);
        String refreshedToken = emailChanged
                ? jwtService.generateToken(saved.getId(), saved.getEmail())
                : null;
        return new ProfileUpdateResult(UserResponse.from(saved), refreshedToken);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    public record ProfileUpdateResult(UserResponse user, String refreshedToken) {
    }
}
