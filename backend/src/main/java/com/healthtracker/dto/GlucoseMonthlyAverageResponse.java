package com.healthtracker.dto;

public record GlucoseMonthlyAverageResponse(
        int month,
        Integer avgGlucose,
        long count
) {
}
