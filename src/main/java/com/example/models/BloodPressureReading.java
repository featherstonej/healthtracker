package com.example.models;

import java.sql.Date;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import com.fasterxml.jackson.annotation.JsonBackReference;

@Entity
@Table(name="bloodpressurereadings")
public class BloodPressureReading {
	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="bloodpressurereadingid", unique=true, nullable=false)
	private int bloodPressureReadingId;
	
	@Column(name="readingdate", nullable=false)
	private Date readingDate;
	
	@Column(name="systolic", nullable=false)
	private int systolic;
	
	@Column(name="diastolic", nullable=false)
	private int diastolic;
	
	@Column(name="heartrate", nullable=false)
	private int heartRate;
	
	@JsonBackReference
	@ManyToOne(fetch=FetchType.LAZY)
	@JoinColumn(name="fk_userid")
	private User userHolder;

	public BloodPressureReading() {}

	public BloodPressureReading(Date readingDate, int systolic, int diastolic, int heartRate, User userHolder) {
		super();
		this.readingDate = readingDate;
		this.systolic = systolic;
		this.diastolic = diastolic;
		this.heartRate = heartRate;
		this.userHolder = userHolder;
	}

	public BloodPressureReading(int bloodPressureReadingId, Date readingDate, int systolic, int diastolic,
			int heartRate, User userHolder) {
		super();
		this.bloodPressureReadingId = bloodPressureReadingId;
		this.readingDate = readingDate;
		this.systolic = systolic;
		this.diastolic = diastolic;
		this.heartRate = heartRate;
		this.userHolder = userHolder;
	}

	public int getBloodPressureReadingId() {
		return bloodPressureReadingId;
	}

	public void setBloodPressureReadingId(int bloodPressureReadingId) {
		this.bloodPressureReadingId = bloodPressureReadingId;
	}

	public Date getReadingDate() {
		return readingDate;
	}

	public void setReadingDate(Date readingDate) {
		this.readingDate = readingDate;
	}

	public int getSystolic() {
		return systolic;
	}

	public void setSystolic(int systolic) {
		this.systolic = systolic;
	}

	public int getDiastolic() {
		return diastolic;
	}

	public void setDiastolic(int diastolic) {
		this.diastolic = diastolic;
	}

	public int getHeartRate() {
		return heartRate;
	}

	public void setHeartRate(int heartRate) {
		this.heartRate = heartRate;
	}

	public User getUserHolder() {
		return userHolder;
	}

	public void setUserHolder(User userHolder) {
		this.userHolder = userHolder;
	}
	
}
