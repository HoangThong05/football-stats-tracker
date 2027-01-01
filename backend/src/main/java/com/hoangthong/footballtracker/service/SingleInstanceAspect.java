package com.hoangthong.footballtracker.service;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** Ngoai cung (truoc @Transactional): chi tra quyen SAU KHI giao dich cua job da commit. +10: phai sau ExposeInvocationInterceptor cua Spring. */
@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class SingleInstanceAspect {

    private final JobLease lease;

    public SingleInstanceAspect(JobLease lease) {
        this.lease = lease;
    }

    @Around("@annotation(single)")
    public Object runOnce(ProceedingJoinPoint job, SingleInstance single) throws Throwable {
        if (!lease.tryAcquire(single.value(), Duration.ofMinutes(single.maxMinutes()))) return null;
        try {
            return job.proceed();
        } finally {
            lease.release(single.value());
        }
    }
}
