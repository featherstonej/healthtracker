package com.healthtracker.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record GlucoseReadingRequest(
        @NotNull(message = "Reading date and time is required")
        LocalDateTime readingAt,

        @NotNull(message = "Glucose level is required")
        @Min(value = 20, message = "Glucose level must be at least 20")
        @Max(value = 1000, message = "Glucose level must be at most 1000")
        Integer glucoseLevel,

        boolean beforeMeal,

        boolean tooMuchFood,

        boolean notEnoughFood,

        @Size(max = 500, message = "Notes must be at most 500 characters")
        String notes
) {
}
