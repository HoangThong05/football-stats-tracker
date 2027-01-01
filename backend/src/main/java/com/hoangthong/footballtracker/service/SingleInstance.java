package com.hoangthong.footballtracker.service;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Job nen chi chay o mot ban backend tai mot thoi diem (SingleInstanceAspect). Ban kia bo qua nhip do. */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface SingleInstance {

    String value();

    /** Ban backend chet giua chung thi sau bay nhieu phut ban khac moi duoc chay. */
    int maxMinutes() default 10;
}
