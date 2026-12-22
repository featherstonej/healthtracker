package com.healthtracker.dto;

import com.healthtracker.entity.BloodType;

public record BloodTypeResponse(
        Long id,
        String type
) {
    public static BloodTypeResponse from(BloodType bloodType) {
        return new BloodTypeResponse(bloodType.getId(), bloodType.getType());
    }
}
