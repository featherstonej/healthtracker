package com.healthtracker.dto;

import com.healthtracker.entity.BloodPressureReading;
import java.time.LocalDateTime;

public record BloodPressureReadingResponse(
        Long id,
        LocalDateTime readingAt,
        Integer systolic,
        Integer diastolic,
        Integer heartRate,
        String notes
) {
    public static BloodPressureReadingResponse from(BloodPressureReading reading) {
        return new BloodPressureReadingResponse(
                reading.getId(),
                reading.getReadingAt(),
                reading.getSystolic(),
                reading.getDiastolic(),
                reading.getHeartRate(),
                reading.getNotes()
        );
    }
}
