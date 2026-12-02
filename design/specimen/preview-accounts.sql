-- Give the local preview database one signed-in account per role, for screenshots and the UI specimen.
-- Run after `scripts.seed_demo` against the throwaway SQLite file of backend/tests/e2e/server.py.
-- That server accepts any token equal to a user's auth_subject, so these subjects are the tokens.
-- Synthetic people only.

UPDATE users SET auth_subject = 'preview-coordinator'
WHERE id = (SELECT id FROM users WHERE role = 'coordinator' ORDER BY full_name LIMIT 1);

UPDATE users SET auth_subject = 'preview-practitioner'
WHERE id = (SELECT id FROM users WHERE role = 'professional' AND auth_subject LIKE 'demo-seed:%' ORDER BY full_name LIMIT 1);

INSERT OR IGNORE INTO users (id, auth_subject, email, full_name, role)
VALUES (lower(hex(randomblob(16))), 'preview-admin', 'admin@demo.rafael.invalid', 'Morgan Admin', 'admin');

INSERT OR IGNORE INTO users (id, auth_subject, email, full_name, role)
VALUES (lower(hex(randomblob(16))), 'preview-patient', 'patient.preview@demo.rafael.invalid', 'Patient Aperçu', 'patient');

-- Link the patient account to the first seeded patient record, so the patient pages have data.
UPDATE patients SET user_id = (SELECT id FROM users WHERE auth_subject = 'preview-patient')
WHERE id = (SELECT id FROM patients WHERE user_id IS NULL ORDER BY last_name, first_name LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM patients WHERE user_id = (SELECT id FROM users WHERE auth_subject = 'preview-patient'));
