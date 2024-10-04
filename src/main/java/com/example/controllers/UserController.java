package com.example.controllers;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.models.User;
import com.example.services.UserService;

@RestController("UserController")
@RequestMapping("/api")
public class UserController {
	
	@Autowired
	private UserService uServ;
	
	 @GetMapping("/getUsers")
	 public @ResponseBody List<User> getUsers() {
		 return uServ.getAllUsers();
	 }
	 
	 @PostMapping("/createUser")
	 public @ResponseBody User createUser(@RequestBody User user) {
		 return uServ.insertUser(user);
	 }
	 
	 @PostMapping("/getUserByEmail")
	 public @ResponseBody User getUserByEmail(@RequestBody User user) {
		 System.out.println(user);
		 return uServ.getUserByEmail(user);
	 }

}
