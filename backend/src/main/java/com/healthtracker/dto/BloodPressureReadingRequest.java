package com.healthtracker.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record BloodPressureReadingRequest(
        @NotNull(message = "Reading date and time is required")
        LocalDateTime readingAt,

        @NotNull(message = "Systolic pressure is required")
        @Min(value = 40, message = "Systolic must be at least 40")
        @Max(value = 300, message = "Systolic must be at most 300")
        Integer systolic,

        @NotNull(message = "Diastolic pressure is required")
        @Min(value = 20, message = "Diastolic must be at least 20")
        @Max(value = 200, message = "Diastolic must be at most 200")
        Integer diastolic,

        @NotNull(message = "Heart rate is required")
        @Min(value = 20, message = "Heart rate must be at least 20")
        @Max(value = 250, message = "Heart rate must be at most 250")
        Integer heartRate,

        @Size(max = 500, message = "Notes must be at most 500 characters")
        String notes
) {
}
