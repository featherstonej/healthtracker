package com.healthtracker.repository;

import com.healthtracker.entity.GlucoseReading;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GlucoseReadingRepository extends JpaRepository<GlucoseReading, Long> {

    List<GlucoseReading> findByUserIdOrderByReadingAtDesc(Long userId);

    List<GlucoseReading> findByUserIdAndReadingAtGreaterThanEqualAndReadingAtLessThanOrderByReadingAtDesc(
            Long userId,
            LocalDateTime start,
            LocalDateTime end
    );

    Optional<GlucoseReading> findByIdAndUserId(Long id, Long userId);

    @Query("SELECT DISTINCT YEAR(r.readingAt) FROM GlucoseReading r WHERE r.user.id = :userId ORDER BY YEAR(r.readingAt) DESC")
    List<Integer> findDistinctYearsByUserId(@Param("userId") Long userId);
}
