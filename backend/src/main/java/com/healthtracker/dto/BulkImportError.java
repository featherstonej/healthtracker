package com.healthtracker.dto;

public record BulkImportError(
        int rowIndex,
        String message
) {
}
