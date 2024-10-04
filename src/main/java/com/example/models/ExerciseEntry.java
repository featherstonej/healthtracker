package com.example.models;

import java.sql.Date;

import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.FetchType;
import javax.persistence.GeneratedValue;
import javax.persistence.GenerationType;
import javax.persistence.Id;
import javax.persistence.JoinColumn;
import javax.persistence.ManyToOne;
import javax.persistence.Table;

import com.fasterxml.jackson.annotation.JsonBackReference;

@Entity
@Table(name="exerciseentries")
public class ExerciseEntry {
	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="exerciseentryid", unique=true,nullable=false)
	private int exerciseEntryId;
	
	@Column(name="entrydate", nullable=false)
	private Date entryDate;
	
	@Column(name="calories", nullable=false)
	private int calories;
	
	@JsonBackReference
	@ManyToOne(fetch=FetchType.LAZY)
	@JoinColumn(name="fk_userid")
	private User userHolder;
	
}
