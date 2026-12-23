package com.example.backend;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;

import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class BackendApplication {

	private static final Logger log = LoggerFactory.getLogger(BackendApplication.class);

	public static void main(String[] args) {
		SpringApplication.run(BackendApplication.class, args);
	}

	@Bean
	@ConditionalOnBean(JdbcTemplate.class)
	public CommandLineRunner migrateDb(JdbcTemplate jdbcTemplate) {
		return args -> {
			try {
				int updated = jdbcTemplate.update(
					"UPDATE seller_orders SET status = 'DELIVERING' WHERE status IN ('PENDING', 'ACCEPTED')"
				);
				log.info("Migrated {} legacy seller order statuses to DELIVERING.", updated);
			} catch (org.springframework.dao.DataAccessException e) {
				log.debug("Migration skipped or already executed: {}", e.getMessage());
			}
		};
	}
}
