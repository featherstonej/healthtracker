package com.healthtracker.service;

import com.healthtracker.dto.BloodPressureBulkImportRequest;
import com.healthtracker.dto.BloodPressureImportRow;
import com.healthtracker.dto.BloodPressureMonthlyAverageResponse;
import com.healthtracker.dto.BloodPressureReadingRequest;
import com.healthtracker.dto.BloodPressureReadingResponse;
import com.healthtracker.dto.BulkImportError;
import com.healthtracker.dto.BulkImportResponse;
import com.healthtracker.entity.BloodPressureReading;
import com.healthtracker.entity.User;
import com.healthtracker.exception.ResourceNotFoundException;
import com.healthtracker.exception.UnauthorizedException;
import com.healthtracker.repository.BloodPressureReadingRepository;
import com.healthtracker.repository.UserRepository;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BloodPressureReadingService {

    private static final int MAX_IMPORT_ERRORS = 50;

    private final BloodPressureReadingRepository readingRepository;
    private final UserRepository userRepository;

    public BloodPressureReadingService(
            BloodPressureReadingRepository readingRepository,
            UserRepository userRepository
    ) {
        this.readingRepository = readingRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<BloodPressureReadingResponse> listReadings(Long userId, Integer year) {
        List<BloodPressureReading> readings;
        if (year != null) {
            LocalDateTime start = LocalDateTime.of(year, 1, 1, 0, 0);
            LocalDateTime end = LocalDateTime.of(year + 1, 1, 1, 0, 0);
            readings = readingRepository
                    .findByUserIdAndReadingAtGreaterThanEqualAndReadingAtLessThanOrderByReadingAtDesc(
                            userId, start, end);
        } else {
            readings = readingRepository.findByUserIdOrderByReadingAtDesc(userId);
        }
        return readings.stream()
                .map(BloodPressureReadingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Integer> getYears(Long userId) {
        return readingRepository.findDistinctYearsByUserId(userId);
    }

    @Transactional(readOnly = true)
    public List<BloodPressureMonthlyAverageResponse> getMonthlyAverages(Long userId, Integer year) {
        int targetYear = year != null ? year : Year.now().getValue();
        LocalDateTime start = LocalDateTime.of(targetYear, 1, 1, 0, 0);
        LocalDateTime end = LocalDateTime.of(targetYear + 1, 1, 1, 0, 0);

        List<BloodPressureReading> readings = readingRepository
                .findByUserIdAndReadingAtGreaterThanEqualAndReadingAtLessThanOrderByReadingAtDesc(
                        userId, start, end);

        Map<Integer, List<BloodPressureReading>> byMonth = readings.stream()
                .collect(Collectors.groupingBy(r -> r.getReadingAt().getMonthValue()));

        List<BloodPressureMonthlyAverageResponse> result = new ArrayList<>(12);
        for (int month = 1; month <= 12; month++) {
            List<BloodPressureReading> monthReadings = byMonth.get(month);
            if (monthReadings == null || monthReadings.isEmpty()) {
                result.add(new BloodPressureMonthlyAverageResponse(month, null, null, null, 0L));
            } else {
                long count = monthReadings.size();
                int avgSystolic = (int) Math.round(monthReadings.stream()
                        .mapToInt(BloodPressureReading::getSystolic)
                        .average()
                        .orElse(0));
                int avgDiastolic = (int) Math.round(monthReadings.stream()
                        .mapToInt(BloodPressureReading::getDiastolic)
                        .average()
                        .orElse(0));
                int avgHeartRate = (int) Math.round(monthReadings.stream()
                        .mapToInt(BloodPressureReading::getHeartRate)
                        .average()
                        .orElse(0));
                result.add(new BloodPressureMonthlyAverageResponse(
                        month, avgSystolic, avgDiastolic, avgHeartRate, count));
            }
        }
        return result;
    }

    @Transactional
    public BloodPressureReadingResponse create(Long userId, BloodPressureReadingRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("User not found"));

        BloodPressureReading reading = new BloodPressureReading();
        reading.setUser(user);
        applyFields(reading, request);

        BloodPressureReading saved = readingRepository.save(reading);
        return BloodPressureReadingResponse.from(saved);
    }

    @Transactional
    public BloodPressureReadingResponse update(Long userId, Long readingId, BloodPressureReadingRequest request) {
        BloodPressureReading reading = readingRepository.findByIdAndUserId(readingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Blood pressure reading not found"));

        applyFields(reading, request);
        BloodPressureReading saved = readingRepository.save(reading);
        return BloodPressureReadingResponse.from(saved);
    }

    @Transactional
    public void delete(Long userId, Long readingId) {
        BloodPressureReading reading = readingRepository.findByIdAndUserId(readingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Blood pressure reading not found"));
        readingRepository.delete(reading);
    }

    @Transactional
    public BulkImportResponse bulkImport(Long userId, BloodPressureBulkImportRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("User not found"));

        List<BloodPressureReading> existingReadings = readingRepository.findByUserIdOrderByReadingAtDesc(userId);
        Set<BpKey> seenKeys = new HashSet<>(existingReadings.size());
        for (BloodPressureReading existing : existingReadings) {
            seenKeys.add(new BpKey(
                    existing.getReadingAt(),
                    existing.getSystolic(),
                    existing.getDiastolic(),
                    existing.getHeartRate()
            ));
        }

        List<BloodPressureImportRow> rows = request.readings();
        List<BloodPressureReading> toSave = new ArrayList<>();
        List<BulkImportError> errors = new ArrayList<>();
        int duplicateCount = 0;
        int invalidCount = 0;

        for (int rowIndex = 0; rowIndex < rows.size(); rowIndex++) {
            BloodPressureImportRow row = rows.get(rowIndex);
            String validationError = validateImportRow(row);
            if (validationError != null) {
                invalidCount++;
                if (errors.size() < MAX_IMPORT_ERRORS) {
                    errors.add(new BulkImportError(rowIndex, validationError));
                }
                continue;
            }

            BpKey key = new BpKey(row.readingAt(), row.systolic(), row.diastolic(), row.heartRate());
            if (!seenKeys.add(key)) {
                duplicateCount++;
                continue;
            }

            BloodPressureReading entity = new BloodPressureReading();
            entity.setUser(user);
            entity.setReadingAt(row.readingAt());
            entity.setSystolic(row.systolic());
            entity.setDiastolic(row.diastolic());
            entity.setHeartRate(row.heartRate());
            entity.setNotes(row.notes() != null ? row.notes().trim() : null);
            toSave.add(entity);
        }

        if (!toSave.isEmpty()) {
            readingRepository.saveAll(toSave);
        }

        return new BulkImportResponse(toSave.size(), duplicateCount, invalidCount, errors);
    }

    private static String validateImportRow(BloodPressureImportRow row) {
        if (row == null) {
            return "Row is empty";
        }
        List<String> problems = new ArrayList<>();
        if (row.readingAt() == null) {
            problems.add("Reading date and time is required");
        }
        if (row.systolic() == null) {
            problems.add("Systolic pressure is required");
        } else if (row.systolic() < 40 || row.systolic() > 300) {
            problems.add("Systolic must be between 40 and 300");
        }
        if (row.diastolic() == null) {
            problems.add("Diastolic pressure is required");
        } else if (row.diastolic() < 20 || row.diastolic() > 200) {
            problems.add("Diastolic must be between 20 and 200");
        }
        if (row.heartRate() == null) {
            problems.add("Heart rate is required");
        } else if (row.heartRate() < 20 || row.heartRate() > 250) {
            problems.add("Heart rate must be between 20 and 250");
        }
        if (row.notes() != null && row.notes().trim().length() > 500) {
            problems.add("Notes must be at most 500 characters");
        }
        return problems.isEmpty() ? null : String.join("; ", problems);
    }

    private record BpKey(LocalDateTime readingAt, int systolic, int diastolic, int heartRate) {
    }

    private static void applyFields(BloodPressureReading reading, BloodPressureReadingRequest request) {
        reading.setReadingAt(request.readingAt());
        reading.setSystolic(request.systolic());
        reading.setDiastolic(request.diastolic());
        reading.setHeartRate(request.heartRate());
        reading.setNotes(request.notes() != null ? request.notes().trim() : null);
    }
}
