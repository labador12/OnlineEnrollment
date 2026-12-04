<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

try {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $path = route_path();

    if ($path === '/health' && $method === 'GET') {
        db()->query('SELECT 1');
        json_response(['ok' => true, 'database' => DB_NAME]);
    }

    if ($path === '/programs' && $method === 'GET') {
        require_student();
        $stmt = db()->query('SELECT program_id, program_code, program_name, department FROM programs ORDER BY program_name');
        json_response($stmt->fetchAll());
    }

    if ($path === '/subjects' && $method === 'GET') {
        require_student();
        $sql = 'SELECT s.subject_id AS id, s.subject_code AS code, s.subject_name AS name, s.units,
                       p.program_code, p.program_name,
                       GROUP_CONCAT(CONCAT(sc.day, " ", TIME_FORMAT(sc.start_time, "%h:%i %p"), "-", TIME_FORMAT(sc.end_time, "%h:%i %p")) SEPARATOR ", ") AS schedule
                FROM subjects s
                JOIN programs p ON p.program_id = s.program_id
                LEFT JOIN schedules sc ON sc.subject_id = s.subject_id
                GROUP BY s.subject_id
                ORDER BY s.subject_code';
        json_response(db()->query($sql)->fetchAll());
    }

    if ($path === '/me' && $method === 'GET') {
        $user = require_user();
        $stmt = db()->prepare('SELECT u.user_id, u.full_name AS name, u.email, u.role, s.student_id, s.student_number, s.program_id, p.program_code, p.program_name AS program, s.year_level, s.contact_number AS phone, s.address FROM users u LEFT JOIN students s ON s.user_id = u.user_id LEFT JOIN programs p ON p.program_id = s.program_id WHERE u.user_id = ?');
        $stmt->execute([$user['user_id']]);
        $profile = $stmt->fetch() ?: $user;
        $profile['is_admin'] = ($profile['role'] ?? '') === 'admin';
        json_response($profile);
    }

    if ($path === '/profile' && $method === 'POST') {
        $user = require_student();
        $body = request_body();
        $name = trim((string)($body['name'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $address = trim((string)($body['address'] ?? ''));
        if ($name === '') json_response(['message' => 'Your name is required.'], 422);
        $pdo = db();
        $pdo->beginTransaction();
        try {
            $pdo->prepare('UPDATE users SET full_name = ? WHERE user_id = ?')->execute([$name, $user['user_id']]);
            $pdo->prepare('UPDATE students SET contact_number = ?, address = ? WHERE user_id = ?')->execute([$phone ?: null, $address ?: null, $user['user_id']]);
            $pdo->commit();
            if (session_status() !== PHP_SESSION_ACTIVE) session_start();
            $_SESSION['user']['full_name'] = $name;
            json_response(['ok' => true]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($path === '/login' && $method === 'POST') {
        $body = request_body();
        $email = trim((string)($body['email'] ?? ''));
        $password = (string)($body['password'] ?? '');
        if ($email === '' || $password === '') json_response(['message' => 'Email and password are required.'], 422);
        $stmt = db()->prepare('SELECT user_id, full_name, email, password, role FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]); $user = $stmt->fetch();
        if (!$user || !password_verify($password, $user['password'])) json_response(['message' => 'Invalid email or password.'], 401);
        if (session_status() !== PHP_SESSION_ACTIVE) session_start();
        session_regenerate_id(true);
        unset($user['password']); $_SESSION['user'] = $user;
        json_response(['ok' => true, 'role' => $user['role'], 'user' => $user]);
    }

    if ($path === '/register' && $method === 'POST') {
        $body = request_body();
        $name = trim((string)($body['name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $studentNumber = trim((string)($body['student_number'] ?? ''));
        $password = (string)($body['password'] ?? '');
        if ($name === '' || $studentNumber === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
            json_response(['message' => 'Enter your name, valid email, student number, and a password of at least 8 characters.'], 422);
        }
        $pdo = db();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, 'student')");
            $stmt->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
            $userId = (int)$pdo->lastInsertId();
            $student = $pdo->prepare('INSERT INTO students (user_id, student_number) VALUES (?, ?)');
            $student->execute([$userId, $studentNumber]);
            $pdo->commit();
            if (session_status() !== PHP_SESSION_ACTIVE) session_start();
            session_regenerate_id(true);
            $_SESSION['user'] = ['user_id' => $userId, 'full_name' => $name, 'email' => $email, 'role' => 'student'];
            json_response(['ok' => true, 'role' => 'student']);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            if ($e instanceof PDOException && (string)$e->getCode() === '23000') json_response(['message' => 'That email or student number is already registered.'], 409);
            throw $e;
        }
    }

    if ($path === '/logout' && $method === 'POST') {
        if (session_status() !== PHP_SESSION_ACTIVE) session_start();
        $_SESSION = [];
        session_destroy();
        json_response(['ok' => true]);
    }

    if ($path === '/dashboard' && $method === 'GET') {
        $user = require_user();
        if (($user['role'] ?? '') === 'admin') json_response(['message' => 'Administrators can access the enrollment list only.'], 403);
        $pdo = db();
        $stmt = $pdo->prepare('SELECT s.student_id FROM students s WHERE s.user_id = ?'); $stmt->execute([$user['user_id']]); $studentId = $stmt->fetchColumn();
        $term = $pdo->query("SELECT academic_year, semester FROM academic_years WHERE status = 'Active' ORDER BY start_date DESC LIMIT 1")->fetch();
        $enrollment = null;
        if ($studentId) {
            if ($term) {
                $current = $pdo->prepare('SELECT enrollment_id, status FROM enrollments WHERE student_id = ? AND academic_year = ? AND semester = ? ORDER BY enrollment_date DESC, enrollment_id DESC LIMIT 1');
                $current->execute([$studentId, $term['academic_year'], $term['semester']]);
            } else {
                $current = $pdo->prepare('SELECT enrollment_id, status FROM enrollments WHERE student_id = ? ORDER BY enrollment_date DESC, enrollment_id DESC LIMIT 1');
                $current->execute([$studentId]);
            }
            $enrollment = $current->fetch() ?: null;
        }
        $enrolledUnits = 0; $subjects = [];
        if ($studentId && $enrollment && $enrollment['status'] === 'Approved') { $detail = $pdo->prepare('SELECT sub.subject_code AS code, sub.subject_name AS name, sub.units, GROUP_CONCAT(CONCAT(sc.day, " ", TIME_FORMAT(sc.start_time, "%h:%i %p"), "-", TIME_FORMAT(sc.end_time, "%h:%i %p")) SEPARATOR ", ") AS schedule FROM enrollment_details ed JOIN subjects sub ON sub.subject_id = ed.subject_id LEFT JOIN schedules sc ON sc.subject_id = sub.subject_id WHERE ed.enrollment_id = ? GROUP BY sub.subject_id'); $detail->execute([$enrollment['enrollment_id']]); foreach ($detail as $row) { $enrolledUnits += (float)$row['units']; $subjects[] = $row; } }
        $count = static function (PDO $pdo, string $sql): int { return (int)$pdo->query($sql)->fetchColumn(); };
        $semesterNames = [1 => 'First semester', 2 => 'Second semester', 3 => 'Summer'];
        json_response(['enrollment_status' => $enrollment['status'] ?? 'Not started', 'term' => $term ? $term['academic_year'] . ' · ' . ($semesterNames[(int)$term['semester']] ?? 'Semester') : null, 'enrolled_units' => $enrolledUnits, 'available_subjects' => $count($pdo, 'SELECT COUNT(*) FROM subjects'), 'enrolled_subjects' => $subjects, 'recent_activity' => []]);
    }

    if ($path === '/enrollment/current' && $method === 'GET') {
        $user = require_student();
        $pdo = db();
        $stmt = $pdo->prepare('SELECT s.student_id, s.student_number, s.program_id, s.year_level, s.contact_number, s.address, u.full_name AS name, u.email FROM students s JOIN users u ON u.user_id = s.user_id WHERE s.user_id = ?');
        $stmt->execute([$user['user_id']]); $student = $stmt->fetch();
        if (!$student) json_response(['message' => 'Student profile was not found.'], 404);
        $term = $pdo->query("SELECT academic_year, semester FROM academic_years WHERE status = 'Active' ORDER BY start_date DESC LIMIT 1")->fetch();
        if (!$term) json_response(['student' => ['name' => $student['name'], 'email' => $student['email'], 'student_number' => $student['student_number'], 'phone' => $student['contact_number'], 'address' => $student['address']], 'academic' => null, 'selected_subjects' => []]);
        $semesterNames = [1 => 'First semester', 2 => 'Second semester', 3 => 'Summer'];
        $yearNames = [1 => '1st Year', 2 => '2nd Year', 3 => '3rd Year', 4 => '4th Year', 5 => '5th Year'];
        $academic = ['program' => $student['program_id'], 'year_level' => $yearNames[(int)$student['year_level']] ?? '', 'school_year' => $term['academic_year'], 'semester' => $semesterNames[(int)$term['semester']] ?? ''];
        $enrollment = $pdo->prepare('SELECT enrollment_id, status FROM enrollments WHERE student_id = ? AND academic_year = ? AND semester = ? ORDER BY enrollment_date DESC, enrollment_id DESC LIMIT 1');
        $enrollment->execute([$student['student_id'], $term['academic_year'], $term['semester']]); $current = $enrollment->fetch();
        $selected = [];
        if ($current) { $subjects = $pdo->prepare('SELECT subject_id AS id FROM enrollment_details WHERE enrollment_id = ?'); $subjects->execute([$current['enrollment_id']]); $selected = $subjects->fetchAll(PDO::FETCH_COLUMN); }
        json_response(['student' => ['name' => $student['name'], 'email' => $student['email'], 'student_number' => $student['student_number'], 'phone' => $student['contact_number'], 'address' => $student['address']], 'academic' => $academic, 'selected_subjects' => $selected, 'status' => $current['status'] ?? null]);
    }

    if ($path === '/notifications' && $method === 'GET') {
        $user = require_student();
        $stmt = db()->prepare('SELECT notification_id AS id, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50');
        $stmt->execute([$user['user_id']]); json_response($stmt->fetchAll());
    }

    if ($path === '/students' && $method === 'GET') {
        require_admin();
        json_response(['message' => 'Administrators can access the enrollment list only.'], 403);
    }

    if ($path === '/enrollments' && $method === 'GET') {
        require_admin();
        $status = $_GET['status'] ?? null;
        $sql = "SELECT e.enrollment_id AS id, u.full_name AS name, u.email, s.student_number, p.program_name AS program, e.academic_year, e.semester, e.enrollment_date, e.status, GROUP_CONCAT(CONCAT(sub.subject_code, ' · ', sub.subject_name) ORDER BY sub.subject_code SEPARATOR ', ') AS subjects FROM enrollments e JOIN students s ON s.student_id = e.student_id JOIN users u ON u.user_id = s.user_id LEFT JOIN programs p ON p.program_id = s.program_id LEFT JOIN enrollment_details ed ON ed.enrollment_id = e.enrollment_id LEFT JOIN subjects sub ON sub.subject_id = ed.subject_id";
        if ($status) { $sql .= ' WHERE LOWER(e.status) = LOWER(?)'; $stmt = db()->prepare($sql . ' GROUP BY e.enrollment_id ORDER BY e.enrollment_date DESC'); $stmt->execute([$status]); json_response($stmt->fetchAll()); }
        json_response(db()->query($sql . ' GROUP BY e.enrollment_id ORDER BY e.enrollment_date DESC')->fetchAll());
    }

    if (preg_match('#^/enrollments/(\d+)/(approve|reject)$#', $path, $match) && $method === 'POST') {
        require_admin();
        $newStatus = $match[2] === 'approve' ? 'Approved' : 'Rejected';
        $pdo = db(); $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT s.user_id FROM enrollments e JOIN students s ON s.student_id = e.student_id WHERE e.enrollment_id = ?');
            $stmt->execute([(int)$match[1]]); $userId = $stmt->fetchColumn();
            if (!$userId) { $pdo->rollBack(); json_response(['message' => 'Enrollment was not found.'], 404); }
            $pdo->prepare('UPDATE enrollments SET status = ? WHERE enrollment_id = ?')->execute([$newStatus, (int)$match[1]]);
            $message = 'Your enrollment request was ' . strtolower($newStatus) . '.';
            $pdo->prepare('INSERT INTO notifications (user_id, message) VALUES (?, ?)')->execute([$userId, $message]);
            $pdo->commit();
        } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
        json_response(['ok' => true, 'status' => $newStatus]);
    }

    if ($path === '/enrollments' && $method === 'POST') {
        $user = require_student();
        $body = request_body();
        $academic = $body['academic'] ?? [];
        $subjectIds = array_values(array_filter(array_map('intval', $body['subject_ids'] ?? [])));
        if (!$subjectIds || empty($academic['school_year']) || empty($academic['semester'])) json_response(['message' => 'Student, academic, and subject information are required.'], 422);
        $semesterMap = ['First semester' => 1, 'Second semester' => 2, 'Summer' => 3];
        $semester = is_numeric($academic['semester']) ? (int)$academic['semester'] : ($semesterMap[$academic['semester']] ?? 0);
        if ($semester < 1 || $semester > 3) json_response(['message' => 'Choose a valid semester.'], 422);
        $pdo = db();
        $studentStmt = $pdo->prepare('SELECT student_id FROM students WHERE user_id = ?'); $studentStmt->execute([$user['user_id']]); $studentId = $studentStmt->fetchColumn();
        if (!$studentId) json_response(['message' => 'Student profile was not found.'], 422);
        $programId = (int)($academic['program'] ?? 0);
        $yearLevel = (int)($academic['year_level'] ?? 0);
        $activeTerm = $pdo->prepare("SELECT academic_year_id FROM academic_years WHERE academic_year = ? AND semester = ? AND status = 'Active'");
        $activeTerm->execute([$academic['school_year'], $semester]);
        if (!$activeTerm->fetchColumn()) json_response(['message' => 'The selected academic term is not open for enrollment.'], 422);
        if (count(array_unique($subjectIds)) !== count($subjectIds)) json_response(['message' => 'A subject was selected more than once.'], 422);
        if ($programId < 1) json_response(['message' => 'Choose your academic program.'], 422);
        $programCheck = $pdo->prepare('SELECT program_id FROM programs WHERE program_id = ?');
        $programCheck->execute([$programId]);
        if (!$programCheck->fetchColumn()) json_response(['message' => 'The selected program was not found.'], 422);
        $alreadySubmitted = $pdo->prepare("SELECT enrollment_id FROM enrollments WHERE student_id = ? AND academic_year = ? AND semester = ? AND status IN ('Pending', 'Approved') LIMIT 1");
        $alreadySubmitted->execute([$studentId, $academic['school_year'], $semester]);
        if ($alreadySubmitted->fetchColumn()) json_response(['message' => 'You already have an enrollment for this academic term.'], 409);
        if ($yearLevel < 1 || $yearLevel > 5) json_response(['message' => 'Choose a valid year level.'], 422);
        $subjectCheck = $pdo->prepare('SELECT COUNT(*) FROM subjects WHERE subject_id IN (' . implode(',', array_fill(0, count($subjectIds), '?')) . ') AND program_id = ? AND year_level = ? AND semester = ?');
        $subjectCheck->execute([...$subjectIds, $programId, $yearLevel, $semester]);
        if ((int)$subjectCheck->fetchColumn() !== count($subjectIds)) json_response(['message' => 'One or more selected subjects are not available for your program.'], 422);
        $pdo->beginTransaction();
        try {
            $updateStudent = $pdo->prepare('UPDATE students SET program_id = ?, year_level = ? WHERE student_id = ?');
            $updateStudent->execute([$programId, $yearLevel > 0 ? $yearLevel : null, $studentId]);
            $stmt = $pdo->prepare("INSERT INTO enrollments (student_id, academic_year, semester, status) VALUES (?, ?, ?, 'Pending')");
            $stmt->execute([$studentId, $academic['school_year'], $semester]); $enrollmentId = (int)$pdo->lastInsertId();
            $detail = $pdo->prepare('INSERT INTO enrollment_details (enrollment_id, subject_id) VALUES (?, ?)'); foreach ($subjectIds as $subjectId) $detail->execute([$enrollmentId, $subjectId]);
            $pdo->commit(); json_response(['ok' => true, 'enrollment_id' => $enrollmentId], 201);
        } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
    }

    json_response(['message' => 'API route not found.'], 404);
} catch (PDOException $e) {
    json_response(['message' => 'Database connection/query failed. Check XAMPP MySQL and api/config.php.'], 500);
} catch (Throwable $e) {
    json_response(['message' => 'Unexpected server error.'], 500);
}
