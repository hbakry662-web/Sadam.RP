-- جيل القرآن — Jeel Al-Quran | SQLite schema (mirrors the Supabase/PostgreSQL model documented in README)
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY, key TEXT UNIQUE NOT NULL, name_ar TEXT NOT NULL, is_staff INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS permissions (
  id INTEGER PRIMARY KEY, key TEXT UNIQUE NOT NULL, name_ar TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'general'
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_key TEXT NOT NULL REFERENCES roles(key), permission_key TEXT NOT NULL REFERENCES permissions(key),
  PRIMARY KEY (role_key, permission_key)
);
CREATE TABLE IF NOT EXISTS user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id), role_key TEXT NOT NULL REFERENCES roles(key), PRIMARY KEY (user_id, role_key)
);

CREATE TABLE IF NOT EXISTS branches (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  address TEXT, phone TEXT, email TEXT, manager_user_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  name TEXT NOT NULL, role TEXT NOT NULL REFERENCES roles(key), phone TEXT,
  branch_id INTEGER REFERENCES branches(id), status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), last_login_at TEXT, notes TEXT
);
CREATE TABLE IF NOT EXISTS branch_users (
  user_id INTEGER NOT NULL REFERENCES users(id), branch_id INTEGER NOT NULL REFERENCES branches(id),
  PRIMARY KEY (user_id, branch_id)
);
CREATE TABLE IF NOT EXISTS institution_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS academic_years (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, start_date TEXT, end_date TEXT, is_current INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')), expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id), user_role TEXT,
  action TEXT NOT NULL, entity_type TEXT, entity_id TEXT, details TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, original_name TEXT, mime TEXT, size_bytes INTEGER,
  storage_path TEXT NOT NULL, uploaded_by INTEGER REFERENCES users(id), visibility TEXT NOT NULL DEFAULT 'private',
  retention_until TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS educational_programs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, status TEXT NOT NULL DEFAULT 'active');
CREATE TABLE IF NOT EXISTS levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, program_id INTEGER REFERENCES educational_programs(id),
  order_index INTEGER NOT NULL DEFAULT 0, description TEXT, status TEXT NOT NULL DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
  student_number TEXT UNIQUE NOT NULL, branch_id INTEGER REFERENCES branches(id), level_id INTEGER REFERENCES levels(id),
  gender TEXT, birth_date TEXT, address TEXT, photo_file_id INTEGER REFERENCES files(id),
  join_date TEXT, memorization_level TEXT DEFAULT 'beginner', status TEXT NOT NULL DEFAULT 'active', notes TEXT
);
CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
  teacher_number TEXT UNIQUE NOT NULL, branch_id INTEGER REFERENCES branches(id), specialty TEXT, qualification TEXT,
  bio TEXT, join_date TEXT, status TEXT NOT NULL DEFAULT 'active', salary_amount REAL DEFAULT 0, notes TEXT
);
CREATE TABLE IF NOT EXISTS parents (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER UNIQUE NOT NULL REFERENCES users(id), relation TEXT
);
CREATE TABLE IF NOT EXISTS student_parents (
  student_id INTEGER NOT NULL REFERENCES students(id), parent_id INTEGER NOT NULL REFERENCES parents(id),
  is_primary INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (student_id, parent_id)
);
CREATE TABLE IF NOT EXISTS halaqat (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, branch_id INTEGER REFERENCES branches(id),
  teacher_id INTEGER REFERENCES teachers(id), level_id INTEGER REFERENCES levels(id), type TEXT NOT NULL DEFAULT 'memorization',
  capacity INTEGER NOT NULL DEFAULT 15, meeting_days TEXT NOT NULL DEFAULT '[6,0,2]',
  start_time TEXT NOT NULL DEFAULT '16:00', end_time TEXT NOT NULL DEFAULT '17:30',
  status TEXT NOT NULL DEFAULT 'active', plan_summary TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS halaqa_students (
  halaqa_id INTEGER NOT NULL REFERENCES halaqat(id), student_id INTEGER NOT NULL REFERENCES students(id),
  joined_at TEXT NOT NULL DEFAULT (datetime('now')), status TEXT NOT NULL DEFAULT 'active',
  PRIMARY KEY (halaqa_id, student_id)
);
CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT, halaqa_id INTEGER REFERENCES halaqat(id), teacher_id INTEGER REFERENCES teachers(id),
  title TEXT, day_of_week INTEGER NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL,
  effective_from TEXT, effective_to TEXT
);
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, halaqa_id INTEGER REFERENCES halaqat(id), teacher_id INTEGER REFERENCES teachers(id),
  branch_id INTEGER REFERENCES branches(id), title TEXT, class_type TEXT NOT NULL DEFAULT 'memorization',
  session_date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, meeting_url TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled', notes TEXT, report TEXT, report_recorded_at TEXT,
  created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS class_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER NOT NULL REFERENCES classes(id),
  student_id INTEGER NOT NULL REFERENCES students(id), status TEXT NOT NULL DEFAULT 'present',
  recorded_by INTEGER REFERENCES users(id), recorded_at TEXT, note TEXT, UNIQUE(class_id, student_id)
);

CREATE TABLE IF NOT EXISTS memorization_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), created_by INTEGER REFERENCES users(id),
  surah INTEGER NOT NULL, from_ayah INTEGER NOT NULL DEFAULT 1, to_ayah INTEGER NOT NULL,
  start_date TEXT NOT NULL, target_date TEXT, status TEXT NOT NULL DEFAULT 'in_progress',
  progress_percent INTEGER NOT NULL DEFAULT 0, notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS memorization_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), teacher_id INTEGER REFERENCES teachers(id),
  surah INTEGER NOT NULL, ayah_from INTEGER, ayah_to INTEGER, entry_type TEXT NOT NULL DEFAULT 'new',
  progress_percent INTEGER NOT NULL DEFAULT 0, entry_date TEXT NOT NULL, notes TEXT
);
CREATE TABLE IF NOT EXISTS revision_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), teacher_id INTEGER REFERENCES teachers(id),
  surah INTEGER NOT NULL, juz INTEGER, hizb INTEGER, last_date TEXT NOT NULL, result_score REAL,
  mastery INTEGER DEFAULT 3, notes TEXT
);
CREATE TABLE IF NOT EXISTS quran_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id),
  halaqa_id INTEGER REFERENCES halaqat(id), teacher_id INTEGER REFERENCES teachers(id),
  surah INTEGER NOT NULL, from_ayah INTEGER NOT NULL DEFAULT 1, to_ayah INTEGER NOT NULL DEFAULT 1,
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')), status TEXT NOT NULL DEFAULT 'pending', graded_at TEXT
);
CREATE TABLE IF NOT EXISTS audio_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT, submission_id INTEGER REFERENCES quran_submissions(id),
  student_id INTEGER NOT NULL REFERENCES students(id), teacher_id INTEGER REFERENCES teachers(id), halaqa_id INTEGER REFERENCES halaqat(id),
  surah INTEGER NOT NULL, from_ayah INTEGER NOT NULL DEFAULT 1, to_ayah INTEGER NOT NULL DEFAULT 1,
  file_id INTEGER REFERENCES files(id), duration_seconds INTEGER DEFAULT 0, source TEXT NOT NULL DEFAULT 'recorded',
  status TEXT NOT NULL DEFAULT 'new', reviewed_by INTEGER REFERENCES users(id), reviewed_at TEXT,
  mistakes TEXT, notes TEXT, archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS teacher_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT, audio_record_id INTEGER REFERENCES audio_records(id), student_id INTEGER NOT NULL REFERENCES students(id),
  teacher_id INTEGER REFERENCES teachers(id), type TEXT NOT NULL DEFAULT 'audio', rating REAL,
  mistakes TEXT, comment TEXT, voice_file_id INTEGER REFERENCES files(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assessment_criteria (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, order_index INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'memorization',
  scope TEXT NOT NULL DEFAULT 'halaqa', student_id INTEGER REFERENCES students(id), halaqa_id INTEGER REFERENCES halaqat(id),
  teacher_id INTEGER REFERENCES teachers(id), exam_date TEXT NOT NULL, max_score REAL NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'scheduled', notes TEXT, created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS exam_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT, exam_id INTEGER NOT NULL REFERENCES exams(id), student_id INTEGER NOT NULL REFERENCES students(id),
  score REAL NOT NULL, notes TEXT, recorded_by INTEGER REFERENCES users(id), recorded_at TEXT, UNIQUE(exam_id, student_id)
);
CREATE TABLE IF NOT EXISTS periodic_assessments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), teacher_id INTEGER REFERENCES teachers(id),
  period_type TEXT NOT NULL DEFAULT 'monthly', period_start TEXT NOT NULL, period_end TEXT NOT NULL,
  overall_score REAL NOT NULL DEFAULT 0, strengths TEXT, weaknesses TEXT, recommendations TEXT, next_goals TEXT,
  status TEXT NOT NULL DEFAULT 'submitted', reviewed_by INTEGER REFERENCES users(id), reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS assessment_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT, assessment_id INTEGER NOT NULL REFERENCES periodic_assessments(id),
  criteria_id INTEGER NOT NULL REFERENCES assessment_criteria(id), score REAL NOT NULL DEFAULT 0, UNIQUE(assessment_id, criteria_id)
);
CREATE TABLE IF NOT EXISTS student_performance_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), assessment_id INTEGER REFERENCES periodic_assessments(id),
  overall_score REAL NOT NULL, recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT, teacher_id INTEGER REFERENCES teachers(id),
  halaqa_id INTEGER REFERENCES halaqat(id), due_date TEXT, file_id INTEGER REFERENCES files(id),
  status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS assignment_targets (assignment_id INTEGER NOT NULL REFERENCES assignments(id), student_id INTEGER NOT NULL REFERENCES students(id), PRIMARY KEY (assignment_id, student_id));
CREATE TABLE IF NOT EXISTS assignment_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id INTEGER NOT NULL REFERENCES assignments(id), student_id INTEGER NOT NULL REFERENCES students(id),
  content TEXT, file_id INTEGER REFERENCES files(id), audio_file_id INTEGER REFERENCES files(id),
  submitted_at TEXT, status TEXT NOT NULL DEFAULT 'submitted', score REAL, feedback TEXT,
  graded_by INTEGER REFERENCES users(id), graded_at TEXT, UNIQUE(assignment_id, student_id)
);
CREATE TABLE IF NOT EXISTS learning_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'lesson', category TEXT,
  level_id INTEGER REFERENCES levels(id), halaqa_id INTEGER REFERENCES halaqat(id), branch_id INTEGER REFERENCES branches(id),
  url TEXT, file_id INTEGER REFERENCES files(id), description TEXT, visibility TEXT NOT NULL DEFAULT 'all',
  created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, period TEXT NOT NULL DEFAULT 'monthly', price REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EGP', description TEXT, status TEXT NOT NULL DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), plan_id INTEGER REFERENCES subscription_plans(id),
  branch_id INTEGER REFERENCES branches(id), start_date TEXT NOT NULL, end_date TEXT NOT NULL, amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', payment_status TEXT NOT NULL DEFAULT 'unpaid', notes TEXT, created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_number TEXT UNIQUE NOT NULL, student_id INTEGER NOT NULL REFERENCES students(id),
  subscription_id INTEGER REFERENCES subscriptions(id), amount REAL NOT NULL DEFAULT 0, discount REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL, currency TEXT NOT NULL DEFAULT 'EGP', status TEXT NOT NULL DEFAULT 'unpaid',
  due_date TEXT, issue_date TEXT NOT NULL, notes TEXT, created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS invoice_items (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_id INTEGER NOT NULL REFERENCES invoices(id), description TEXT, amount REAL NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, receipt_number TEXT UNIQUE NOT NULL, invoice_id INTEGER REFERENCES invoices(id),
  student_id INTEGER NOT NULL REFERENCES students(id), subscription_id INTEGER REFERENCES subscriptions(id),
  amount REAL NOT NULL, method TEXT NOT NULL DEFAULT 'cash', paid_at TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'EGP',
  note TEXT, received_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT, description TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'other', amount REAL NOT NULL,
  branch_id INTEGER REFERENCES branches(id), spent_at TEXT NOT NULL, recorded_by INTEGER REFERENCES users(id), notes TEXT
);
CREATE TABLE IF NOT EXISTS teacher_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, teacher_id INTEGER NOT NULL REFERENCES teachers(id), period_label TEXT,
  amount REAL NOT NULL, type TEXT NOT NULL DEFAULT 'salary', status TEXT NOT NULL DEFAULT 'due',
  paid_at TEXT, recorded_by INTEGER REFERENCES users(id), notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS certificate_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, cert_type TEXT NOT NULL, title_ar TEXT NOT NULL,
  body_template TEXT, signature_name TEXT, signature_role TEXT, accent TEXT DEFAULT 'green', active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS certificate_requirements (
  id INTEGER PRIMARY KEY AUTOINCREMENT, cert_type TEXT NOT NULL, condition_type TEXT NOT NULL,
  threshold_json TEXT NOT NULL DEFAULT '{}', required INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS certificate_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), cert_type TEXT NOT NULL,
  template_id INTEGER REFERENCES certificate_templates(id), requested_by INTEGER REFERENCES users(id), reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending', decided_by INTEGER REFERENCES users(id), decided_at TEXT, decision_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, certificate_number TEXT UNIQUE NOT NULL, code TEXT UNIQUE NOT NULL,
  student_id INTEGER NOT NULL REFERENCES students(id), cert_type TEXT NOT NULL, template_id INTEGER REFERENCES certificate_templates(id),
  title TEXT NOT NULL, achievement_summary TEXT, issued_at TEXT NOT NULL, issued_by INTEGER REFERENCES users(id),
  approved_by INTEGER REFERENCES users(id), status TEXT NOT NULL DEFAULT 'issued', revoked_at TEXT, revoked_reason TEXT,
  verification_count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS certificate_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, verified_at TEXT NOT NULL DEFAULT (datetime('now')), ip TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), type TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL, body TEXT, link TEXT, entity_type TEXT, entity_id TEXT, read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS alert_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT, rule_key TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'academic', description TEXT, severity TEXT NOT NULL DEFAULT 'medium',
  config_json TEXT NOT NULL DEFAULT '{}', cooldown_hours INTEGER NOT NULL DEFAULT 24, enabled INTEGER NOT NULL DEFAULT 1, action_hint TEXT
);
CREATE TABLE IF NOT EXISTS system_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, rule_key TEXT, category TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'medium',
  title TEXT NOT NULL, description TEXT, entity_type TEXT, entity_id TEXT, subject_label TEXT,
  suggested_action TEXT, assignee_user_id INTEGER REFERENCES users(id), status TEXT NOT NULL DEFAULT 'new',
  resolve_note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT, dedup_key TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS alert_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, alert_id INTEGER NOT NULL REFERENCES system_alerts(id), action TEXT NOT NULL,
  note TEXT, by_user_id INTEGER REFERENCES users(id), at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_message_at TEXT
);
CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id INTEGER NOT NULL REFERENCES conversations(id), user_id INTEGER NOT NULL REFERENCES users(id),
  last_read_at TEXT, PRIMARY KEY (conversation_id, user_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  sender_id INTEGER NOT NULL REFERENCES users(id), body TEXT, file_id INTEGER REFERENCES files(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS enrollment_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, applicant_name TEXT NOT NULL, gender TEXT, birth_date TEXT,
  parent_name TEXT NOT NULL, parent_phone TEXT NOT NULL, parent_email TEXT, level_id INTEGER REFERENCES levels(id),
  program TEXT, branch_id INTEGER REFERENCES branches(id), preferred_times TEXT, notes TEXT,
  status TEXT NOT NULL DEFAULT 'new', review_note TEXT, reviewed_by INTEGER REFERENCES users(id), reviewed_at TEXT,
  converted_student_id INTEGER REFERENCES students(id), created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_students_branch ON students(branch_id);
CREATE INDEX IF NOT EXISTS idx_hs_student ON halaqa_students(student_id);
CREATE INDEX IF NOT EXISTS idx_classes_date ON classes(session_date);
CREATE INDEX IF NOT EXISTS idx_classes_halaqa ON classes(halaqa_id);
CREATE INDEX IF NOT EXISTS idx_att_student ON class_attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_audio_student ON audio_records(student_id);
CREATE INDEX IF NOT EXISTS idx_audio_teacher ON audio_records(teacher_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON system_alerts(status);
CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_pa_student ON periodic_assessments(student_id);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id);
