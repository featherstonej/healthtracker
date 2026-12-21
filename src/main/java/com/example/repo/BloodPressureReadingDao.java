package com.example.repo;

import java.util.List;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.transaction.Transactional;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.security.core.parameters.P;
import org.springframework.stereotype.Repository;

import com.example.models.BloodPressureReading;
import com.example.models.User;

@Transactional
@Repository("bloodPressureReadingDao")
public interface BloodPressureReadingDao extends CrudRepository<BloodPressureReading, Integer> {
	public List<BloodPressureReading> findAll();
	public List<BloodPressureReading> findByUserHolder(User user);

	/*
		Select all readings by user and year
	 */
	@Modifying
	@Query(value = "select * \n" +
			"from bloodpressurereadings \n" +
			"where fk_userid = :userid \n" +
			"\tand date_part('year', readingdate) = :year;", nativeQuery = true)
	public List<BloodPressureReading> getAllByUserAndYear(@Param("userid") int userid, @Param("year") int year);
	/*
		Average systolic reading queries
	 */
	@Modifying
	@Query(value="with months as (\r\n" + 
			"	SELECT generate_series(1, 12) as month, :userid as fk_userid\r\n" + 
			")\r\n" + 
			"select case \r\n" + 
			"		when floor(avg(b2.systolic)) is null then 0 \r\n" + 
			"			else floor(avg(b2.systolic)) end as avg_sys, m.month\r\n" + 
			"from bloodpressurereadings b2 right outer join months m on extract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\r\n" + 
			"group by m.month order by m.month;", nativeQuery=true)
	public List<Integer> monSysAverage(@Param("userid") int userid);

	@Modifying
	@Query(value = "with \n" +
			"months as (SELECT generate_series(1, 12) as month, :userid as fk_userid),\n" +
			"month_avg as (\n" +
			"select floor(avg(b2.systolic)) as avg_sys, m.month\n" +
			"from bloodpressurereadings b2 \n" +
			"\tright outer join months m on \n" +
			"\t\textract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\n" +
			"where date_part('year', b2.readingdate) = :year \n" +
			"group by m.month order by m.month)\n" +
			"select case \n" +
			"\twhen ma.avg_sys is null then 0\n" +
			"\telse ma.avg_sys end as avg_sys, m.month\n" +
			"from month_avg ma\n" +
			"\tright outer join months m on \n" +
			"\t\tma.month = m.month;", nativeQuery = true)
	public List<Integer> monSysAverage(@Param("userid") int userid, @Param("year") int year);

	/*
		Average diastolic reading queries
	 */
	@Modifying
	@Query(value="with months as (\r\n" + 
			"	SELECT generate_series(1, 12) as month, :userid as fk_userid\r\n" + 
			")\r\n" + 
			"select case \r\n" + 
			"		when floor(avg(b2.diastolic)) is null then 0 \r\n" + 
			"			else floor(avg(b2.diastolic)) end as avg_dia, m.month\r\n" +
			"from bloodpressurereadings b2 right outer join months m on extract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\r\n" +  
			"group by m.month order by m.month;", nativeQuery=true)
	public List<Integer> monDiaAverage(@Param("userid") int userid);

	@Modifying
	@Query(value = "with \n" +
			"months as (SELECT generate_series(1, 12) as month, :userid as fk_userid),\n" +
			"month_avg as (\n" +
			"select floor(avg(b2.diastolic)) as avg_dia, m.month\n" +
			"from bloodpressurereadings b2 \n" +
			"\tright outer join months m on \n" +
			"\t\textract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\n" +
			"where date_part('year', b2.readingdate) = :year \n" +
			"group by m.month order by m.month)\n" +
			"select case \n" +
			"\twhen ma.avg_dia is null then 0\n" +
			"\telse ma.avg_dia end as avg_dia, m.month\n" +
			"from month_avg ma\n" +
			"\tright outer join months m on \n" +
			"\t\tma.month = m.month;", nativeQuery = true)
	public List<Integer> monDiaAverage(@Param("userid") int userid, @Param("year") int year);


	/*
		Average heart rate queries
	 */
	@Modifying
	@Query(value="with months as (\r\n" + 
			"	SELECT generate_series(1, 12) as month, :userid as fk_userid\r\n" + 
			")\r\n" + 
			"select case \r\n" + 
			"		when floor(avg(b2.heartrate)) is null then 0 \r\n" + 
			"			else floor(avg(b2.heartrate)) end as avg_heart, m.month\r\n" +
			"from bloodpressurereadings b2 right outer join months m on extract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\r\n" +  
			"group by m.month order by m.month;", nativeQuery=true)
	public List<Integer> monHearRateAverage(@Param("userid") int userid);

	@Modifying
	@Query(value = "with \n" +
			"months as (SELECT generate_series(1, 12) as month, :userid as fk_userid),\n" +
			"month_avg as (\n" +
			"select floor(avg(b2.heartrate)) as avg_heart, m.month\n" +
			"from bloodpressurereadings b2 \n" +
			"\tright outer join months m on \n" +
			"\t\textract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\n" +
			"where date_part('year', b2.readingdate) = :year \n" +
			"group by m.month order by m.month)\n" +
			"select case \n" +
			"\twhen ma.avg_heart is null then 0\n" +
			"\telse ma.avg_heart end as avg_heart_rate, m.month\n" +
			"from month_avg ma\n" +
			"\tright outer join months m on \n" +
			"\t\tma.month = m.month;", nativeQuery = true)
	public List<Integer> monHeartRateAverage(@Param("userid") int userid, @Param("year") int year);
}
