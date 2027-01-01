package com.hoangthong.footballtracker.service;

import java.time.Duration;

/** Quyen chay mot job nen: luc deploy co hai ban backend, chi MOT ban duoc chay. */
public interface JobLease {

    /** true = duoc chay. Khong hoi duoc database -> false (job nao cung can database). */
    boolean tryAcquire(String job, Duration atMost);

    void release(String job);

    JobLease ALWAYS = new JobLease() {
        @Override public boolean tryAcquire(String job, Duration atMost) { return true; }
        @Override public void release(String job) { }
    };
}
