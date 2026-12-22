package com.healthtracker.dto;

import java.util.List;

public record BulkImportResponse(
        int importedCount,
        int duplicateCount,
        int invalidCount,
        List<BulkImportError> errors
) {
}
