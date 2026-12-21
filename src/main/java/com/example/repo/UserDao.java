package com.example.repo;

import java.util.List;

import jakarta.transaction.Transactional;

import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import com.example.models.User;

@Transactional
@Repository("userDao")
public interface UserDao extends CrudRepository<User, Integer> {
	public List<User> findAll();
	public User findByUserId(int userId);
	public User findByEmail(String email);
}
