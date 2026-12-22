package com.healthtracker.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record BloodPressureBulkImportRequest(
        @NotNull(message = "Readings list is required")
        @Size(min = 1, max = 5000, message = "Readings list must contain between 1 and 5000 items")
        List<BloodPressureImportRow> readings
) {
}
