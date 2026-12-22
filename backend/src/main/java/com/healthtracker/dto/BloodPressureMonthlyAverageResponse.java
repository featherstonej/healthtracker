package com.healthtracker.dto;

public record BloodPressureMonthlyAverageResponse(
        int month,
        Integer avgSystolic,
        Integer avgDiastolic,
        Integer avgHeartRate,
        long count
) {
}
