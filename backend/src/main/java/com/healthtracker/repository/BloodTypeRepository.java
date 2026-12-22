package com.healthtracker.repository;

import com.healthtracker.entity.BloodType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BloodTypeRepository extends JpaRepository<BloodType, Long> {

    List<BloodType> findAllByOrderByIdAsc();
}
