package com.example.services;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.example.models.User;
import com.example.repo.UserDao;

@Service("userService")
public class UserService {

	@Autowired
	private UserDao uDao;

	public User insertUser(User user) {
		return uDao.save(user);
	}

	public User getUserById(User user) {
		return uDao.findByUserId(user.getUserId());
	}

	public List<User> getAllUsers() {
		return uDao.findAll();
	}

	public User getUserByEmail(User user) {
		User dbUser = uDao.findByEmail(user.getEmail());
		if(dbUser == null) {
			return null;
		} else {
			if(user.getUserPassword().equals(dbUser.getUserPassword())) {
				return dbUser;				
			} else {
				return null;
			}
		}
	}
}
