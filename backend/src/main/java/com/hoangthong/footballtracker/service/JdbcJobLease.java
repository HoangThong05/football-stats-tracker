package com.hoangthong.footballtracker.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

/**
 * Bang job_lease. Dung mot dong co han (khong dung advisory lock theo phien: pooler cua Neon khong giu phien).
 * Ban backend bi tat ngang thi quyen tu het han.
 */
@Component
public class JdbcJobLease implements JobLease {

    private static final Logger log = LoggerFactory.getLogger(JdbcJobLease.class);

    private final JdbcTemplate jdbc;
    private final String owner = UUID.randomUUID().toString();

    public JdbcJobLease(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public boolean tryAcquire(String job, Duration atMost) {
        try {
            return jdbc.update("""
                    INSERT INTO job_lease (job, owner, locked_until) VALUES (?, ?, clock_timestamp() + ? * interval '1 second')
                    ON CONFLICT (job) DO UPDATE SET owner = EXCLUDED.owner, locked_until = EXCLUDED.locked_until
                     WHERE job_lease.locked_until <= clock_timestamp()
                    """, job, owner, atMost.toSeconds()) == 1;
        } catch (RuntimeException ex) {
            log.error("Khong xin duoc quyen chay job {} -> bo qua nhip nay: {}", job, ex.getMessage());
            return false;
        }
    }

    @Override
    public void release(String job) {
        try {
            jdbc.update("UPDATE job_lease SET locked_until = clock_timestamp() WHERE job = ? AND owner = ?", job, owner);
        } catch (RuntimeException ex) {
            log.warn("Khong tra duoc quyen job {}, se tu het han: {}", job, ex.getMessage());
        }
    }
}
