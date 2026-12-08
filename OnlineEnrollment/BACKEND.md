x# Online Enrollment Backend

This project uses a PHP API with PDO, MySQL/MariaDB, and PHP sessions. The backend entry point is [`api/index.php`](api/index.php); database connection and authentication helpers are in [`api/config.php`](api/config.php). The API returns JSON and is intended to be served from the same origin as the portal so the browser can send its PHP session cookie.

## Local XAMPP setup

1. Put the project folder under XAMPP's `htdocs` directory (for example, `C:\xampp2\htdocs\OnlineEnrollment`).
2. Start Apache and MySQL in XAMPP.
3. Create/import the schema from [`database/sql/online_enrollment.sql`](database/sql/online_enrollment.sql) using phpMyAdmin. It creates/uses the `online_enrollment` database.
4. Check `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASS` in [`api/config.php`](api/config.php) against the local MySQL settings.
5. Optional SQL files: `create_admin.sql` creates or updates the local administrator; `seed_demo_data.sql` adds explicitly labeled demo catalog rows; `student_status_migration.sql` adds the status column to an older schema that does not already have it. The main schema already defines that column, so do not run the migration on a fresh schema.
6. Open `http://localhost/OnlineEnrollment/api/health`. A successful response includes `"database":"online_enrollment"`.

The API uses `password_hash()` and `password_verify()` for passwords. Do not store plain-text passwords. Student registration creates a student account and signs it in; admin accounts are created separately.

## Authentication and response behavior

Requests that need a signed-in account use the PHP session cookie. Send JSON request bodies with `Content-Type: application/json`. Successful routes return JSON; errors include a `message` and an appropriate HTTP status such as `401` (not signed in), `403` (wrong role/inactive student), `404` (missing record/route), `409` (duplicate or conflicting record), or `422` (invalid input). The health route is public.

Role rules:

- **Student:** can access their profile, dashboard, catalog, notifications, and enrollment submission. Inactive student accounts cannot use student-only routes or sign in.
- **Admin:** can list/update/activate/deactivate/delete students and review enrollment requests. Admin routes require the `admin` role.
- **Registration:** the public `/register` route always creates a `student`; it does not accept a role from the client.

## API routes

Routes below are relative to `/api` (for example, `/api/login`).

| Method | Route | Access | Behavior |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Checks the database connection and returns its configured name. |
| `POST` | `/login` | Public | Verifies email/password and starts an authenticated session. |
| `POST` | `/register` | Public | Creates a student account and signs the student in. |
| `POST` | `/logout` | Session | Clears and ends the current session. |
| `GET` | `/me` | Signed in | Returns the current user and, for students, their student profile. |
| `GET` | `/programs` | Signed in | Lists programs. |
| `GET` | `/subjects` | Active student | Lists subjects with program details and schedule text. |
| `POST` | `/profile` | Active student | Updates the student's name, phone, and address. |
| `GET` | `/dashboard` | Active student | Returns current-term status, units, and approved subjects. |
| `GET` | `/enrollment/current` | Active student | Returns profile, active-term selection, and any existing enrollment status. |
| `POST` | `/enrollments` | Active student | Submits selected subjects for the active academic term. |
| `GET` | `/notifications` | Active student | Lists the student's latest notifications. |
| `GET` | `/students` | Admin | Lists student accounts. |
| `PATCH` | `/students/{student_id}` | Admin | Updates student name, email, student number, program, year, phone, and address. |
| `POST` | `/students/{student_id}/status` | Admin | Sets status to `Active` or `Inactive`. |
| `DELETE` | `/students/{student_id}` | Admin | Deletes a student only if the student has no enrollment history. |
| `GET` | `/enrollments` | Admin | Lists enrollment records; optional `?status=Pending` filter. |
| `POST` | `/enrollments/{enrollment_id}/approve` | Admin | Approves an enrollment and notifies the student. |
| `POST` | `/enrollments/{enrollment_id}/reject` | Admin | Rejects an enrollment and notifies the student. |

### Login request

```json
{
  "email": "student@example.edu",
  "password": "your-password"
}
```

Login returns `{ "ok": true, "role": "student"|"admin", "user": {...} }` and sets the session cookie.

### Student registration request

```json
{
  "name": "Student Name",
  "email": "student@example.edu",
  "student_number": "2026-00001",
  "password": "at-least-eight-characters"
}
```

### Profile update request

```json
{
  "name": "Student Name",
  "phone": "09xxxxxxxxx",
  "address": "Street, City"
}
```

### Enrollment submission request

```json
{
  "academic": {
    "program": 1,
    "year_level": 1,
    "school_year": "2026-2027",
    "semester": "First semester"
  },
  "subject_ids": [1, 2]
}
```

The semester may also be sent as `1`, `2`, or `3` (`First semester`, `Second semester`, or `Summer`). The API requires the requested school year and semester to be active, and validates that every subject belongs to the selected program, year, and semester. Successful submissions are saved with `Pending` status for administrator review.

## Database tables

The schema defines these tables and relationships:

- `users`: login identity, password hash, and `student`/`admin` role.
- `students`: student number, contact/profile details, program, year, and active status; linked to `users`.
- `programs`: program code, name, and department.
- `subjects`: subject code/name/units and its program, year, and semester.
- `schedules`: day, time, and room linked to a subject.
- `academic_years`: academic year, semester, dates, and active/inactive flag.
- `enrollments`: student, academic term, submission date, and pending/approved/rejected status.
- `enrollment_details`: subjects selected for an enrollment.
- `notifications`: messages associated with a user.

The API does not add curriculum data automatically. The subject-selection list reflects rows already present in `subjects`; each subject must match the student's chosen program, year, and semester to pass enrollment validation.
