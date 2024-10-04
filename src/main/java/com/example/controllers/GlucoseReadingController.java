package com.example.controllers;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.models.GlucoseReading;
import com.example.models.User;
import com.example.services.GlucoseReadingService;

@RestController("GlucoseReadingController")
@RequestMapping("/api")
public class GlucoseReadingController {
	
	@Autowired
	private GlucoseReadingService gServ;
	
	@GetMapping("/getGlucoseReading")
	public @ResponseBody  List<GlucoseReading> getGlucoseReadings() {
		return gServ.getAllReadings();
	}
	
	@PostMapping("/getAvgSugar")
	public @ResponseBody List<Integer> getAverageReadings(@RequestBody User user) {
		return gServ.getAverageReadings(user);
	}
	
	@PostMapping("/getGlucoseByUser")
	public @ResponseBody List<GlucoseReading> getGlucoseReadingsByUser(@RequestBody User user) {
		return gServ.getAllReadingsByUser(user);
	}
	
	@PostMapping("/createGlucose")
	public @ResponseBody GlucoseReading createReading(@RequestBody GlucoseReading reading) {
		return gServ.insertGlucoseReading(reading);
	}
}
