-- Optional local demo catalog for a newly recreated OnlineEnrollment database.
-- This file only inserts rows that are missing. It does not delete or replace existing data.
SET NAMES utf8mb4;

INSERT INTO programs (program_code, program_name, department)
SELECT 'DEMO-IT', 'Bachelor of Science in Information Technology (Demo)', 'Computing (Demo)'
WHERE NOT EXISTS (SELECT 1 FROM programs WHERE program_code = 'DEMO-IT');

SET @demo_program_id := (SELECT program_id FROM programs WHERE program_code = 'DEMO-IT' LIMIT 1);

INSERT INTO subjects (subject_code, subject_name, units, program_id, year_level, semester)
SELECT 'D-IT101', 'Fundamentals of Computing (Demo)', 3.0, @demo_program_id, 1, 1
WHERE @demo_program_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM subjects WHERE subject_code = 'D-IT101');
INSERT INTO subjects (subject_code, subject_name, units, program_id, year_level, semester)
SELECT 'D-IT102', 'Programming Fundamentals (Demo)', 3.0, @demo_program_id, 1, 1
WHERE @demo_program_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM subjects WHERE subject_code = 'D-IT102');
INSERT INTO subjects (subject_code, subject_name, units, program_id, year_level, semester)
SELECT 'D-GE101', 'Understanding the Self (Demo)', 3.0, @demo_program_id, 1, 1
WHERE @demo_program_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM subjects WHERE subject_code = 'D-GE101');
INSERT INTO subjects (subject_code, subject_name, units, program_id, year_level, semester)
SELECT 'D-MATH101', 'College Algebra (Demo)', 3.0, @demo_program_id, 1, 1
WHERE @demo_program_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM subjects WHERE subject_code = 'D-MATH101');

INSERT INTO schedules (subject_id, `day`, start_time, end_time, room)
SELECT s.subject_id, 'MWF', '08:00:00', '09:00:00', 'Demo Room 1'
FROM subjects s WHERE s.subject_code = 'D-IT101'
  AND NOT EXISTS (SELECT 1 FROM schedules x WHERE x.subject_id = s.subject_id);
INSERT INTO schedules (subject_id, `day`, start_time, end_time, room)
SELECT s.subject_id, 'MWF', '09:00:00', '10:00:00', 'Demo Room 1'
FROM subjects s WHERE s.subject_code = 'D-IT102'
  AND NOT EXISTS (SELECT 1 FROM schedules x WHERE x.subject_id = s.subject_id);
INSERT INTO schedules (subject_id, `day`, start_time, end_time, room)
SELECT s.subject_id, 'TR', '08:00:00', '09:30:00', 'Demo Room 2'
FROM subjects s WHERE s.subject_code = 'D-GE101'
  AND NOT EXISTS (SELECT 1 FROM schedules x WHERE x.subject_id = s.subject_id);
INSERT INTO schedules (subject_id, `day`, start_time, end_time, room)
SELECT s.subject_id, 'TR', '09:30:00', '11:00:00', 'Demo Room 2'
FROM subjects s WHERE s.subject_code = 'D-MATH101'
  AND NOT EXISTS (SELECT 1 FROM schedules x WHERE x.subject_id = s.subject_id);

INSERT INTO academic_years (academic_year, semester, status, start_date, end_date)
SELECT '2026-2027', 1, 'Active', '2026-12-01', '2027-05-31'
WHERE NOT EXISTS (SELECT 1 FROM academic_years WHERE academic_year = '2026-2027' AND semester = 1)
  AND NOT EXISTS (SELECT 1 FROM academic_years WHERE status = 'Active');
