package com.example.repo;

import java.util.List;

import jakarta.transaction.Transactional;

import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import com.example.models.BloodType;

@Transactional
@Repository("bloodTypeDao")
public interface BloodTypeDao extends CrudRepository<BloodType, Integer> {
	public List<BloodType> findAll();
}
