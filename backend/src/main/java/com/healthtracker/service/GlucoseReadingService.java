package com.healthtracker.service;

import com.healthtracker.dto.GlucoseMonthlyAverageResponse;
import com.healthtracker.dto.GlucoseReadingRequest;
import com.healthtracker.dto.GlucoseReadingResponse;
import com.healthtracker.entity.GlucoseReading;
import com.healthtracker.entity.User;
import com.healthtracker.exception.ResourceNotFoundException;
import com.healthtracker.exception.UnauthorizedException;
import com.healthtracker.repository.GlucoseReadingRepository;
import com.healthtracker.repository.UserRepository;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GlucoseReadingService {

    private final GlucoseReadingRepository readingRepository;
    private final UserRepository userRepository;

    public GlucoseReadingService(
            GlucoseReadingRepository readingRepository,
            UserRepository userRepository
    ) {
        this.readingRepository = readingRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<GlucoseReadingResponse> listReadings(Long userId, Integer year) {
        List<GlucoseReading> readings;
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
                .map(GlucoseReadingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Integer> getYears(Long userId) {
        return readingRepository.findDistinctYearsByUserId(userId);
    }

    @Transactional(readOnly = true)
    public List<GlucoseMonthlyAverageResponse> getMonthlyAverages(Long userId, Integer year) {
        int targetYear = year != null ? year : Year.now().getValue();
        LocalDateTime start = LocalDateTime.of(targetYear, 1, 1, 0, 0);
        LocalDateTime end = LocalDateTime.of(targetYear + 1, 1, 1, 0, 0);

        List<GlucoseReading> readings = readingRepository
                .findByUserIdAndReadingAtGreaterThanEqualAndReadingAtLessThanOrderByReadingAtDesc(
                        userId, start, end);

        Map<Integer, List<GlucoseReading>> byMonth = readings.stream()
                .collect(Collectors.groupingBy(r -> r.getReadingAt().getMonthValue()));

        List<GlucoseMonthlyAverageResponse> result = new ArrayList<>(12);
        for (int month = 1; month <= 12; month++) {
            List<GlucoseReading> monthReadings = byMonth.get(month);
            if (monthReadings == null || monthReadings.isEmpty()) {
                result.add(new GlucoseMonthlyAverageResponse(month, null, 0L));
            } else {
                long count = monthReadings.size();
                int avgGlucose = (int) Math.round(monthReadings.stream()
                        .mapToInt(GlucoseReading::getGlucoseLevel)
                        .average()
                        .orElse(0));
                result.add(new GlucoseMonthlyAverageResponse(month, avgGlucose, count));
            }
        }
        return result;
    }

    @Transactional
    public GlucoseReadingResponse create(Long userId, GlucoseReadingRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("User not found"));

        GlucoseReading reading = new GlucoseReading();
        reading.setUser(user);
        applyFields(reading, request);

        GlucoseReading saved = readingRepository.save(reading);
        return GlucoseReadingResponse.from(saved);
    }

    @Transactional
    public GlucoseReadingResponse update(Long userId, Long readingId, GlucoseReadingRequest request) {
        GlucoseReading reading = readingRepository.findByIdAndUserId(readingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Glucose reading not found"));

        applyFields(reading, request);
        GlucoseReading saved = readingRepository.save(reading);
        return GlucoseReadingResponse.from(saved);
    }

    @Transactional
    public void delete(Long userId, Long readingId) {
        GlucoseReading reading = readingRepository.findByIdAndUserId(readingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Glucose reading not found"));
        readingRepository.delete(reading);
    }

    private static void applyFields(GlucoseReading reading, GlucoseReadingRequest request) {
        reading.setReadingAt(request.readingAt());
        reading.setGlucoseLevel(request.glucoseLevel());
        reading.setBeforeMeal(request.beforeMeal());
        reading.setTooMuchFood(request.tooMuchFood());
        reading.setNotEnoughFood(request.notEnoughFood());
        reading.setNotes(request.notes() != null ? request.notes().trim() : null);
    }
}
