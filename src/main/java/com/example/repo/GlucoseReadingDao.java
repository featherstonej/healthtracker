package com.example.repo;

import java.util.List;

import jakarta.transaction.Transactional;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.CrudRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.models.GlucoseReading;
import com.example.models.User;

@Transactional
@Repository("glucoseReadingDao")
public interface GlucoseReadingDao extends CrudRepository<GlucoseReading, Integer> {
	public List<GlucoseReading> findAll();
	public List<GlucoseReading> findByUserHolder(User user);
	
	@Modifying
	@Query(value="with months as (\r\n" + 
			"	SELECT generate_series(1, 12) as month, :userid as fk_userid \r\n" + 
			")\r\n" + 
			"select case \r\n" + 
			"		when floor(avg(b2.glucosereading)) is null then 0 \r\n" + 
			"			else floor(avg(b2.glucosereading)) end as avg_sys, m.month\r\n" + 
			"from glucosereadings b2 right outer join months m on extract (month from b2.readingdate ) = m.month and b2.fk_userid = m.fk_userid\r\n" + 
			"group by m.month order by m.month;", nativeQuery=true)
	public List<Integer> monSugarAverage(@Param("userid") int userid);

}
