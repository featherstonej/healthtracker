package com.healthtracker.dto;

import com.healthtracker.entity.User;
import java.time.LocalDate;

public record UserResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        LocalDate dateOfBirth,
        BloodTypeResponse bloodType
) {
    public static UserResponse from(User user) {
        BloodTypeResponse bloodTypeResponse = user.getBloodType() != null
                ? BloodTypeResponse.from(user.getBloodType())
                : null;
        return new UserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getDateOfBirth(),
                bloodTypeResponse
        );
    }
}
