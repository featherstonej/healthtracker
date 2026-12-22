package com.healthtracker.service;

import com.healthtracker.dto.BloodTypeResponse;
import com.healthtracker.repository.BloodTypeRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BloodTypeService {

    private final BloodTypeRepository bloodTypeRepository;

    public BloodTypeService(BloodTypeRepository bloodTypeRepository) {
        this.bloodTypeRepository = bloodTypeRepository;
    }

    @Transactional(readOnly = true)
    public List<BloodTypeResponse> getAllBloodTypes() {
        return bloodTypeRepository.findAllByOrderByIdAsc().stream()
                .map(BloodTypeResponse::from)
                .toList();
    }
}
