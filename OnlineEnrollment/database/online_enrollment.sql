-- Online Enrollment System database for XAMPP (MySQL/MariaDB)
-- Import this file with phpMyAdmin, or run it from the MySQL command line.

CREATE DATABASE IF NOT EXISTS online_enrollment
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE online_enrollment;

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS programs (
  program_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  program_code VARCHAR(20) NOT NULL,
  program_name VARCHAR(150) NOT NULL,
  department VARCHAR(100) NOT NULL,
  PRIMARY KEY (program_id),
  UNIQUE KEY uq_programs_code (program_code),
  KEY idx_programs_name (program_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL COMMENT 'Store a PHP password_hash() value; never store plain text.',
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_created (role, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS students (
  student_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  student_number VARCHAR(30) NOT NULL,
  birthdate DATE DEFAULT NULL,
  gender ENUM('Male', 'Female', 'Other') DEFAULT NULL,
  address TEXT DEFAULT NULL,
  contact_number VARCHAR(20) DEFAULT NULL,
  program_id INT UNSIGNED DEFAULT NULL,
  year_level TINYINT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (student_id),
  UNIQUE KEY uq_students_user (user_id),
  UNIQUE KEY uq_students_number (student_number),
  KEY idx_students_program_year (program_id, year_level),
  CONSTRAINT fk_students_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_students_program
    FOREIGN KEY (program_id) REFERENCES programs (program_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subjects (
  subject_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject_code VARCHAR(20) NOT NULL,
  subject_name VARCHAR(150) NOT NULL,
  units DECIMAL(3,1) NOT NULL,
  program_id INT UNSIGNED NOT NULL,
  year_level TINYINT UNSIGNED NOT NULL,
  semester TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (subject_id),
  UNIQUE KEY uq_subjects_code (subject_code),
  KEY idx_subjects_program_term (program_id, year_level, semester),
  CONSTRAINT fk_subjects_program
    FOREIGN KEY (program_id) REFERENCES programs (program_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS academic_years (
  academic_year_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  academic_year VARCHAR(9) NOT NULL,
  semester TINYINT UNSIGNED NOT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Inactive',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  PRIMARY KEY (academic_year_id),
  UNIQUE KEY uq_academic_year_semester (academic_year, semester),
  KEY idx_academic_year_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollments (
  enrollment_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  academic_year VARCHAR(9) NOT NULL,
  semester TINYINT UNSIGNED NOT NULL,
  enrollment_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  PRIMARY KEY (enrollment_id),
  KEY idx_enrollments_student_term (student_id, academic_year, semester),
  KEY idx_enrollments_status_date (status, enrollment_date),
  KEY idx_enrollments_term (academic_year, semester),
  CONSTRAINT fk_enrollments_student
    FOREIGN KEY (student_id) REFERENCES students (student_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_enrollments_academic_term
    FOREIGN KEY (academic_year, semester)
    REFERENCES academic_years (academic_year, semester)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollment_details (
  detail_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  enrollment_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (detail_id),
  UNIQUE KEY uq_enrollment_subject (enrollment_id, subject_id),
  KEY idx_enrollment_details_subject (subject_id),
  CONSTRAINT fk_enrollment_details_enrollment
    FOREIGN KEY (enrollment_id) REFERENCES enrollments (enrollment_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_enrollment_details_subject
    FOREIGN KEY (subject_id) REFERENCES subjects (subject_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schedules (
  schedule_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject_id INT UNSIGNED NOT NULL,
  `day` VARCHAR(15) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room VARCHAR(50) DEFAULT NULL,
  PRIMARY KEY (schedule_id),
  KEY idx_schedules_subject_day_time (subject_id, `day`, start_time, end_time),
  CONSTRAINT fk_schedules_subject
    FOREIGN KEY (subject_id) REFERENCES subjects (subject_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  notification_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  KEY idx_notifications_user_read_date (user_id, is_read, created_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
