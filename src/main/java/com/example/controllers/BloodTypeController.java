package com.example.controllers;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.models.BloodType;
import com.example.repo.BloodTypeDao;

@RestController("BloodTypeController")
@RequestMapping("/api")
public class BloodTypeController {
	
	/*
	 * @Autowired private BloodTypeService bServ;
	 */
	@Autowired
	private BloodTypeDao bDao;
	
	@GetMapping("/getBloodType")
	public @ResponseBody List<BloodType> getBloodTypes() {
		return bDao.findAll();
	}

}
