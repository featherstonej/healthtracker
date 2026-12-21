package com.example.models;

import java.sql.Date;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonProperty.Access;

@Entity
@Table(name="users")
@JsonIgnoreProperties({"bloodPressureReadings", "glucoseReadings"})
public class User {

	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="userid")
	private int userId;
	
	@Column(name="firstname", length=50)
	private String firstName;
	
	@Column(name="lastname", length=50)
	private String lastName;
	
	@Column(name="email", unique=true, nullable=false, length=150)
	private String email;
	
	@JsonProperty(access = Access.WRITE_ONLY)
	@Column(name="userpassword", nullable=false, length=256)
	private String userPassword;
	
	@Column(name="dob")
	private Date dateOfBirth;
	
	@ManyToOne(fetch=FetchType.LAZY)
	@JoinColumn(name="fk_bloodtypeid")
	private BloodType bloodTypeHolder;
	
	@JsonManagedReference
	@OneToMany(mappedBy="userHolder")
	private List<GlucoseReading> glucoseReadings = new ArrayList<>();
	
	@JsonManagedReference
	@OneToMany(mappedBy="userHolder")
	private List<BloodPressureReading> bloodPressureReadings = new ArrayList<>();
	
	@JsonManagedReference
	@OneToMany(mappedBy="userHolder")
	private List<ExerciseEntry> exerciseEntries = new ArrayList<>();

	public User() {}

	public User(String firstName, String lastName, String email, String userPassword, Date dateOfBirth,
			BloodType bloodTypeHolder, List<GlucoseReading> glucoseReadings) {
		super();
		this.firstName = firstName;
		this.lastName = lastName;
		this.email = email;
		this.userPassword = userPassword;
		this.dateOfBirth = dateOfBirth;
		this.bloodTypeHolder = bloodTypeHolder;
		this.glucoseReadings = glucoseReadings;
	}

	public User(String firstName, String lastName, String email, String userPassword, Date dateOfBirth,
			BloodType bloodTypeHolder) {
		super();
		this.firstName = firstName;
		this.lastName = lastName;
		this.email = email;
		this.userPassword = userPassword;
		this.dateOfBirth = dateOfBirth;
		this.bloodTypeHolder = bloodTypeHolder;
	}

	public User(int userId, String firstName, String lastName, String email, String userPassword, Date dateOfBirth,
			BloodType bloodTypeHolder, List<GlucoseReading> glucoseReadings) {
		super();
		this.userId = userId;
		this.firstName = firstName;
		this.lastName = lastName;
		this.email = email;
		this.userPassword = userPassword;
		this.dateOfBirth = dateOfBirth;
		this.bloodTypeHolder = bloodTypeHolder;
		this.glucoseReadings = glucoseReadings;
	}

	public int getUserId() {
		return userId;
	}

	public void setUserId(int userId) {
		this.userId = userId;
	}

	public String getFirstName() {
		return firstName;
	}

	public void setFirstName(String firstName) {
		this.firstName = firstName;
	}

	public String getLastName() {
		return lastName;
	}

	public void setLastName(String lastName) {
		this.lastName = lastName;
	}

	public String getEmail() {
		return email;
	}

	public void setEmail(String email) {
		this.email = email;
	}

	public String getUserPassword() {
		return userPassword;
	}

	public void setUserPassword(String userPassword) {
		this.userPassword = userPassword;
	}

	public Date getDateOfBirth() {
		return dateOfBirth;
	}

	public void setDateOfBirth(Date dateOfBirth) {
		this.dateOfBirth = dateOfBirth;
	}

	public BloodType getBloodTypeHolder() {
		return bloodTypeHolder;
	}

	public void setBloodTypeHolder(BloodType bloodTypeHolder) {
		this.bloodTypeHolder = bloodTypeHolder;
	}

	public List<GlucoseReading> getGlucoseReadings() {
		return glucoseReadings;
	}

	public void setGlucoseReadings(List<GlucoseReading> glucoseReadings) {
		this.glucoseReadings = glucoseReadings;
	}

	public List<BloodPressureReading> getBloodPressureReadings() {
		return bloodPressureReadings;
	}

	public void setBloodPressureReadings(List<BloodPressureReading> bloodPressureReadings) {
		this.bloodPressureReadings = bloodPressureReadings;
	}

	@Override
	public String toString() {
		return "User [userId=" + userId + ", firstName=" + firstName + ", lastName=" + lastName + ", email=" + email
				+ ", userPassword=" + userPassword + ", dateOfBirth=" + dateOfBirth + ", bloodTypeHolder="
				+ bloodTypeHolder + ", glucoseReadings=" + glucoseReadings + ", bloodPressureReadings="
				+ bloodPressureReadings + "]";
	}
	
}
