package com.healthtracker.dto;

import java.time.LocalDateTime;

public record GlucoseImportRow(
        LocalDateTime readingAt,
        Integer glucoseLevel,
        Boolean beforeMeal,
        Boolean tooMuchFood,
        Boolean notEnoughFood,
        String notes
) {
}
