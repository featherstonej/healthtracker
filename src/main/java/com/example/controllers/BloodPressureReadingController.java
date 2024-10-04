package com.example.controllers;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.models.BloodPressureReading;
import com.example.models.User;
import com.example.services.BloodPressureReadingService;

@RestController("BloodPressureReadingController")
@RequestMapping("/api")
public class BloodPressureReadingController {

	@Autowired
	private BloodPressureReadingService bServ;
	
	@GetMapping("/getBP")
	public @ResponseBody List<BloodPressureReading> getBloodPressureReadings() {
		return bServ.getAllBloodPressureReadings();
	}
	
	@PostMapping("/getAvgBP")
	public @ResponseBody Map<String, List<Integer>> getAverageReadings(@RequestBody User user) {
		return bServ.getAverageReadings(user);
	}
	
	@PostMapping("/getBPByUser")
	public @ResponseBody List<BloodPressureReading> getReadingsByUser(@RequestBody User user) {
		return bServ.getBloodPressureReadingsByUser(user);
	}
	
	@PostMapping("/createBP")
	public @ResponseBody BloodPressureReading createReading(@RequestBody BloodPressureReading reading) {
		return bServ.insertBloodPressureReading(reading);
	}
}
