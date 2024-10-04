package com.example.services;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.example.models.GlucoseReading;
import com.example.models.User;
import com.example.repo.GlucoseReadingDao;

@Service
public class GlucoseReadingService {
	
	@Autowired
	private GlucoseReadingDao gDao;
	
	public GlucoseReadingService() {}
	
	public GlucoseReading insertGlucoseReading(GlucoseReading reading) {
		return gDao.save(reading);
	}
	
	public List<GlucoseReading> getAllReadings() {
		return gDao.findAll();
	}
	
	public List<GlucoseReading> getAllReadingsByUser(User user) {
		return gDao.findByUserHolder(user);
	}
	
	public List<Integer> getAverageReadings(User user) {
		int userid = user.getUserId();
		return gDao.monSugarAverage(userid);
	}
}
