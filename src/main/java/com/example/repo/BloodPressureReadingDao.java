package com.example.repo;

import java.util.List;

import javax.transaction.Transactional;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.models.BloodPressureReading;
import com.example.models.User;

@Transactional
@Repository("bloodPressureReadingDao")
public interface BloodPressureReadingDao extends CrudRepository<BloodPressureReading, Integer> {
	public List<BloodPressureReading> findAll();
	public List<BloodPressureReading> findByUserHolder(User user);
	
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
	@Query(value="with months as (\r\n" + 
			"	SELECT generate_series(1, 12) as month, :userid as fk_userid\r\n" + 
			")\r\n" + 
			"select case \r\n" + 
			"		when floor(avg(b2.diastolic)) is null then 0 \r\n" + 
			"			else floor(avg(b2.diastolic)) end as avg_sys, m.month\r\n" + 
			"from bloodpressurereadings b2 right outer join months m on extract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\r\n" +  
			"group by m.month order by m.month;", nativeQuery=true)
	public List<Integer> monDiaAverage(@Param("userid") int userid);
	
	@Modifying
	@Query(value="with months as (\r\n" + 
			"	SELECT generate_series(1, 12) as month, :userid as fk_userid\r\n" + 
			")\r\n" + 
			"select case \r\n" + 
			"		when floor(avg(b2.heartrate)) is null then 0 \r\n" + 
			"			else floor(avg(b2.heartrate)) end as avg_sys, m.month\r\n" + 
			"from bloodpressurereadings b2 right outer join months m on extract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\r\n" +  
			"group by m.month order by m.month;", nativeQuery=true)
	public List<Integer> monHearRateAverage(@Param("userid") int userid);
}
