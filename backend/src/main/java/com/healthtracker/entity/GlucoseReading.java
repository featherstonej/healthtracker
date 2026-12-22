package com.healthtracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "glucose_readings")
public class GlucoseReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "reading_at", nullable = false)
    private LocalDateTime readingAt;

    @Column(name = "glucose_level", nullable = false)
    private Integer glucoseLevel;

    @Column(name = "before_meal", nullable = false)
    private boolean beforeMeal;

    @Column(name = "too_much_food", nullable = false)
    private boolean tooMuchFood;

    @Column(name = "not_enough_food", nullable = false)
    private boolean notEnoughFood;

    @Column(name = "notes", length = 500)
    private String notes;

    public GlucoseReading() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public LocalDateTime getReadingAt() {
        return readingAt;
    }

    public void setReadingAt(LocalDateTime readingAt) {
        this.readingAt = readingAt;
    }

    public Integer getGlucoseLevel() {
        return glucoseLevel;
    }

    public void setGlucoseLevel(Integer glucoseLevel) {
        this.glucoseLevel = glucoseLevel;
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

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }
}
