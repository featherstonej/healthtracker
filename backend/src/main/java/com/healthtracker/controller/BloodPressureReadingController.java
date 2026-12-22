package com.healthtracker.controller;

import com.healthtracker.dto.BloodPressureBulkImportRequest;
import com.healthtracker.dto.BloodPressureMonthlyAverageResponse;
import com.healthtracker.dto.BloodPressureReadingRequest;
import com.healthtracker.dto.BloodPressureReadingResponse;
import com.healthtracker.dto.BulkImportResponse;
import com.healthtracker.security.AuthenticatedUser;
import com.healthtracker.service.BloodPressureReadingService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/bp-readings")
public class BloodPressureReadingController {

    private final BloodPressureReadingService readingService;

    public BloodPressureReadingController(BloodPressureReadingService readingService) {
        this.readingService = readingService;
    }

    @GetMapping
    public ResponseEntity<List<BloodPressureReadingResponse>> list(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) Integer year
    ) {
        return ResponseEntity.ok(readingService.listReadings(principal.userId(), year));
    }

    @GetMapping("/years")
    public ResponseEntity<List<Integer>> years(@AuthenticationPrincipal AuthenticatedUser principal) {
        return ResponseEntity.ok(readingService.getYears(principal.userId()));
    }

    @GetMapping("/averages")
    public ResponseEntity<List<BloodPressureMonthlyAverageResponse>> averages(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam(required = false) Integer year
    ) {
        return ResponseEntity.ok(readingService.getMonthlyAverages(principal.userId(), year));
    }

    @PostMapping
    public ResponseEntity<BloodPressureReadingResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody BloodPressureReadingRequest request
    ) {
        BloodPressureReadingResponse created = readingService.create(principal.userId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/import")
    public ResponseEntity<BulkImportResponse> bulkImport(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody BloodPressureBulkImportRequest request
    ) {
        return ResponseEntity.ok(readingService.bulkImport(principal.userId(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<BloodPressureReadingResponse> update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody BloodPressureReadingRequest request
    ) {
        return ResponseEntity.ok(readingService.update(principal.userId(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id
    ) {
        readingService.delete(principal.userId(), id);
        return ResponseEntity.noContent().build();
    }
}
