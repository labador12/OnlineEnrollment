-- Local Luneta University administrator account.
-- Change the password after signing in.
INSERT INTO users (full_name, email, password, role)
VALUES ('Luneta Administrator', 'admin@luneta.edu', '$2y$10$aWolTWYn9fWp2GSZvDX0..2HY7LSobnUa1oioMr4a52gTTfbZY.j6', 'admin')
ON DUPLICATE KEY UPDATE role = 'admin', full_name = VALUES(full_name), password = VALUES(password);
