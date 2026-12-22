package com.healthtracker.dto;

import com.healthtracker.entity.GlucoseReading;
import java.time.LocalDateTime;

public record GlucoseReadingResponse(
        Long id,
        LocalDateTime readingAt,
        Integer glucoseLevel,
        boolean beforeMeal,
        boolean tooMuchFood,
        boolean notEnoughFood,
        String notes
) {
    public static GlucoseReadingResponse from(GlucoseReading reading) {
        return new GlucoseReadingResponse(
                reading.getId(),
                reading.getReadingAt(),
                reading.getGlucoseLevel(),
                reading.isBeforeMeal(),
                reading.isTooMuchFood(),
                reading.isNotEnoughFood(),
                reading.getNotes()
        );
    }
}
