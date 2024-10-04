package com.example.models;

import java.util.ArrayList;
import java.util.List;

import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.GeneratedValue;
import javax.persistence.GenerationType;
import javax.persistence.Id;
import javax.persistence.OneToMany;
import javax.persistence.Table;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name="bloodtypes")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler", "users"})
public class BloodType {
	
	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="bloodtypeid", unique=true, nullable=false)
	private int bloodTypeId;
	
	@Column(name="bloodtype", unique=true, nullable=false, length=10)
	private String type;

	@OneToMany(mappedBy="bloodTypeHolder")
	private List<User> users = new ArrayList<>();

	public BloodType() {}

	public BloodType(String type, List<User> users) {
		super();
		this.type = type;
		this.users = users;
	}

	public BloodType(int bloodTypeId, String type, List<User> users) {
		super();
		this.bloodTypeId = bloodTypeId;
		this.type = type;
		this.users = users;
	}

	public List<User> getUsers() {
		return users;
	}

	public void setUsers(List<User> users) {
		this.users = users;
	}

	public int getBloodTypeId() {
		return bloodTypeId;
	}

	public String getType() {
		return type;
	}
	
	public void setType(String type) {
		this.type = type;
	}
}
