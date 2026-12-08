# Luneta University Online Enrollment frontend

Responsive student and registrar portal built with HTML, CSS, and plain JavaScript. There are no frontend framework or package dependencies. Serve `index.html` and the `assets` directory from the PHP application, with the API routes below available at `/api`. The frontend expects the PHP session cookie to authenticate requests.

For the current PHP API routes, authentication rules, database tables, and XAMPP setup, see [BACKEND.md](BACKEND.md).

## XAMPP database setup

The MySQL schema is in [database/sql/online_enrollment.sql](database/sql/online_enrollment.sql). To import it with XAMPP:

1. Open the XAMPP Control Panel and start **MySQL**.
2. Open `http://localhost/phpmyadmin`.
3. Select **Import**, choose `database/sql/online_enrollment.sql`, and select **Import** at the bottom of the page.
4. Confirm that the `online_enrollment` database and its nine tables appear in phpMyAdmin.

The schema creates the database, tables, keys, and relationships. The PHP API still needs to connect to `online_enrollment` and implement the routes below; the SQL import does not create those PHP endpoints. The `users.password` column must contain hashes produced by PHP `password_hash()`, never plain text. Create the initial administrator through a trusted setup process rather than an open public registration form.

## PHP API contract

All routes return JSON. Collection responses can be a bare array or an object containing `data` or `items`. For single records, the frontend accepts a bare object or an object containing `data`. Return a useful `message` string with non-2xx responses so the portal can show it to the user.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/me` | Signed-in user: `name`, `email`, `role`, `student_number`, `program`, `programs`, `year_level`, `school_year`, `semester`, `term`, `max_units`, `is_admin` |
| `GET` | `/api/dashboard` | Student/admin dashboard values; see fields below |
| `GET` | `/api/enrollment/current` | Existing draft enrollment: optional `student`, `academic`, `selected_subjects` |
| `GET` | `/api/programs` | Program choices from the `programs` table; return `program_id`, `program_code`, `program_name`, and `department` |
| `GET` | `/api/subjects` | Available subject catalog |
| `GET` | `/api/students` | Student records for registrar management |
| `GET` | `/api/enrollments?status=pending` | Enrollment requests awaiting review |
| `POST` | `/api/enrollments` | Submit enrollment JSON described below |
| `POST` | `/api/enrollments/{id}/approve` | Approve one request |
| `POST` | `/api/enrollments/{id}/reject` | Reject one request |
| `GET` | `/api/notifications` | Notifications for the current user |
| `POST` | `/api/logout` | End the PHP session |

Subject records should include `id`, `code`, `name` or `description`, `units`, and `schedule`. For reliable overlap prevention, use schedule strings such as `MWF 09:00 AM-10:00 AM` (day codes `M T W R F S U`, 12-hour times). If a schedule cannot be parsed, the frontend conservatively treats an identical schedule string as a conflict.

Enrollment submission body:

```json
{
  "student": {
    "name": "Student Name",
    "email": "student@example.edu",
    "student_number": "2026-00001",
    "phone": "",
    "address": ""
  },
  "academic": {
    "program": "Program name",
    "year_level": "1st Year",
    "school_year": "2026-2027",
    "semester": "First semester"
  },
  "subject_ids": [1, 2]
}
```

Dashboard response fields used by the UI:

- Student: `enrollment_status`, `term`, `enrolled_units`, `available_subjects`, `gpa`, `credits_to_degree`, `academic_progress` (`[{"label":"Jan","value":12}]`), `recent_activity`, `enrolled_subjects`, `profile_complete`, `subjects_selected`.
- Admin: `total_students`, `enrolled_count`, `pending_count`, `available_subjects`, `enrollment_trend` (`[{"label":"Jan","value":12}]`), `recent_activity`, `recent_students`.

The frontend displays an empty chart state when trend data is not supplied; it does not invent chart values. Student identifiers and roles should come from the authenticated PHP session, not client-provided form values.

## Connect it in XAMPP

Place this project inside XAMPP’s web directory, for example:

```text
C:\xampp\htdocs\OnlineEnrollment
```

Start **Apache** and **MySQL** in the XAMPP Control Panel. Import [database/sql/online_enrollment.sql](database/sql/online_enrollment.sql) in phpMyAdmin. Then test the connection in a browser:

```text
http://localhost/OnlineEnrollment/api/health
http://localhost/OnlineEnrollment/api/programs
```

The first URL should return `{"ok":true,"database":"online_enrollment"}`. The second should return the rows from the `programs` table. If your MySQL root account has a password, edit `DB_PASS` in [api/config.php](api/config.php).

The PHP API uses `PDO` prepared statements and reads the PHP session for authenticated student and admin requests. The `/api/login` endpoint expects an email and password; passwords must be created with PHP `password_hash()`.
