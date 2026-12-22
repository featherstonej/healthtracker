package com.healthtracker.dto;

import java.time.LocalDateTime;

public record BloodPressureImportRow(
        LocalDateTime readingAt,
        Integer systolic,
        Integer diastolic,
        Integer heartRate,
        String notes
) {
}
