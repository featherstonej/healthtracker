package com.healthtracker.controller;

import com.healthtracker.dto.BloodTypeResponse;
import com.healthtracker.service.BloodTypeService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/blood-types")
public class BloodTypeController {

    private final BloodTypeService bloodTypeService;

    public BloodTypeController(BloodTypeService bloodTypeService) {
        this.bloodTypeService = bloodTypeService;
    }

    @GetMapping
    public List<BloodTypeResponse> listBloodTypes() {
        return bloodTypeService.getAllBloodTypes();
    }
}
