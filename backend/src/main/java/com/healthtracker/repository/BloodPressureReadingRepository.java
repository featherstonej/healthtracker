package com.healthtracker.repository;

import com.healthtracker.entity.BloodPressureReading;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BloodPressureReadingRepository extends JpaRepository<BloodPressureReading, Long> {

    List<BloodPressureReading> findByUserIdOrderByReadingAtDesc(Long userId);

    List<BloodPressureReading> findByUserIdAndReadingAtGreaterThanEqualAndReadingAtLessThanOrderByReadingAtDesc(
            Long userId,
            LocalDateTime start,
            LocalDateTime end
    );

    Optional<BloodPressureReading> findByIdAndUserId(Long id, Long userId);

    @Query("SELECT DISTINCT YEAR(r.readingAt) FROM BloodPressureReading r WHERE r.user.id = :userId ORDER BY YEAR(r.readingAt) DESC")
    List<Integer> findDistinctYearsByUserId(@Param("userId") Long userId);
}
