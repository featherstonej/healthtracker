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
@Table(name="glucosereadings")
public class GlucoseReading {

	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="glucosereadingid", unique=true, nullable=false)
	private int glucoseReadingId;
	
	@Column(name="readingdate", nullable=false)
	private Date readingDate;
	
	@Column(name="glucosereading")
	private int glucoseReading;
	
	@Column(name="beforemeal")
	private boolean beforeMeal;
	
	@Column(name="toomuchfood")
	private boolean tooMuchFood;
	
	@Column(name="notenoughfood")
	private boolean notEnoughFood;
	
	@JsonBackReference
	@ManyToOne(fetch=FetchType.LAZY)
	@JoinColumn(name="fk_userid")
	private User userHolder;
	
	public GlucoseReading() {
	}

	public GlucoseReading(Date readingDate, int glucoseReading, boolean beforeMeal, boolean tooMuchFood,
			boolean notEnoughFood, User userHolder) {
		super();
		this.readingDate = readingDate;
		this.glucoseReading = glucoseReading;
		this.beforeMeal = beforeMeal;
		this.tooMuchFood = tooMuchFood;
		this.notEnoughFood = notEnoughFood;
		this.userHolder = userHolder;
	}

	public GlucoseReading(int glucoseReadingId, Date readingDate, int glucoseReading, boolean beforeMeal,
			boolean tooMuchFood, boolean notEnoughFood, User userHolder) {
		super();
		this.glucoseReadingId = glucoseReadingId;
		this.readingDate = readingDate;
		this.glucoseReading = glucoseReading;
		this.beforeMeal = beforeMeal;
		this.tooMuchFood = tooMuchFood;
		this.notEnoughFood = notEnoughFood;
		this.userHolder = userHolder;
	}

	public int getGlucoseReadingId() {
		return glucoseReadingId;
	}

	public void setGlucoseReadingId(int glucoseReadingId) {
		this.glucoseReadingId = glucoseReadingId;
	}

	public Date getReadingDate() {
		return readingDate;
	}

	public void setReadingDate(Date readingDate) {
		this.readingDate = readingDate;
	}

	public int getGlucoseReading() {
		return glucoseReading;
	}

	public void setGlucoseReading(int glucoseReading) {
		this.glucoseReading = glucoseReading;
	}

	public boolean isBeforeMeal() {
		return beforeMeal;
	}

	public void setBeforeMeal(boolean beforeMeal) {
		this.beforeMeal = beforeMeal;
	}

	public boolean isTooMuchFood() {
		return tooMuchFood;
	}

	public void setTooMuchFood(boolean tooMuchFood) {
		this.tooMuchFood = tooMuchFood;
	}

	public boolean isNotEnoughFood() {
		return notEnoughFood;
	}

	public void setNotEnoughFood(boolean notEnoughFood) {
		this.notEnoughFood = notEnoughFood;
	}

	public User getUserHolder() {
		return userHolder;
	}

	public void setUserHolder(User userHolder) {
		this.userHolder = userHolder;
	}

	@Override
	public String toString() {
		return "GlucoseReading [glucoseReadingId=" + glucoseReadingId + ", readingDate=" + readingDate
				+ ", glucoseReading=" + glucoseReading + ", beforeMeal=" + beforeMeal + ", tooMuchFood=" + tooMuchFood
				+ ", notEnoughFood=" + notEnoughFood + ", userHolder=" + userHolder + "]";
	}
}
