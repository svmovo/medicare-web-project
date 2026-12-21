-- ============================================================================
-- MediCare - مخطط قاعدة البيانات (SQLite)
-- كل الجداول مربوطة بمفاتيح أجنبية، والقيود اللي بتهم في الشغل الحقيقي
-- (منع الحجز المزدوج، منع الحجز بره مواعيد العمل، منع حذف تخصص مستخدم ...)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- المستخدمين (4 صلاحيات: Admin / Doctor / Receptionist / Patient)
-- كلمة المرور مخزنة مشفرة بـ scrypt، مش نص صريح.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name      TEXT    NOT NULL CHECK (length(trim(full_name)) BETWEEN 3 AND 150),
  email          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT    NOT NULL,
  phone          TEXT,
  role           TEXT    NOT NULL CHECK (role IN ('Admin', 'Doctor', 'Receptionist', 'Patient')),
  account_status TEXT    NOT NULL DEFAULT 'Active' CHECK (account_status IN ('Active', 'Suspended')),
  created_at     TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- ---------------------------------------------------------------------------
-- التخصصات
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS specializations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL UNIQUE,
  description TEXT
);

-- ---------------------------------------------------------------------------
-- الأطباء (كل طبيب له حساب مستخدم)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctors (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  specialization_id INTEGER NOT NULL REFERENCES specializations (id) ON DELETE RESTRICT,
  consultation_fee  REAL    NOT NULL DEFAULT 0 CHECK (consultation_fee >= 0),
  years_experience  INTEGER NOT NULL DEFAULT 0 CHECK (years_experience >= 0),
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_doctors_specialization ON doctors (specialization_id);

-- ---------------------------------------------------------------------------
-- ساعات العمل الأسبوعية لكل طبيب
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS working_hours (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id   INTEGER NOT NULL REFERENCES doctors (id) ON DELETE CASCADE,
  day_of_week TEXT    NOT NULL CHECK (day_of_week IN
                ('Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')),
  start_time  TEXT    NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  end_time    TEXT    NOT NULL CHECK (end_time   GLOB '[0-2][0-9]:[0-5][0-9]'),
  slot_minutes INTEGER NOT NULL DEFAULT 30 CHECK (slot_minutes BETWEEN 5 AND 240),
  CHECK (start_time < end_time),
  UNIQUE (doctor_id, day_of_week, start_time)
);

-- ---------------------------------------------------------------------------
-- المرضى
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  date_of_birth     TEXT,
  gender            TEXT CHECK (gender IN ('Male', 'Female')),
  address           TEXT,
  emergency_contact TEXT
);

-- ---------------------------------------------------------------------------
-- المواعيد
-- قيد unique جزئي بيمنع حجز نفس السلوت مرتين عند نفس الطبيب
-- (الحجوزات الملغية بس هي اللي مسموح تتكرر).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id       INTEGER NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id        INTEGER NOT NULL REFERENCES doctors (id) ON DELETE RESTRICT,
  appointment_date TEXT    NOT NULL CHECK (appointment_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  start_time       TEXT    NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  end_time         TEXT    NOT NULL CHECK (end_time   GLOB '[0-2][0-9]:[0-5][0-9]'),
  status           TEXT    NOT NULL DEFAULT 'Scheduled'
                     CHECK (status IN ('Scheduled', 'CheckedIn', 'Completed', 'Cancelled')),
  queue_number     INTEGER,
  is_demo          INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at       TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  CHECK (end_time > start_time),
  CHECK (appointment_date >= '2000-01-01')
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_appointment_slot
  ON appointments (doctor_id, appointment_date, start_time)
  WHERE status <> 'Cancelled';

CREATE INDEX IF NOT EXISTS ix_appointments_patient ON appointments (patient_id, appointment_date);
CREATE INDEX IF NOT EXISTS ix_appointments_doctor  ON appointments (doctor_id, appointment_date);

-- ---------------------------------------------------------------------------
-- تذاكر الطابور الذكي (رقم الدور بيتزود كل يوم من أول واحد)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS queue_tickets (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments (id) ON DELETE CASCADE,
  doctor_id      INTEGER NOT NULL REFERENCES doctors (id) ON DELETE CASCADE,
  patient_id     INTEGER NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  ticket_date    TEXT    NOT NULL,
  queue_number   INTEGER NOT NULL CHECK (queue_number > 0),
  code           TEXT    NOT NULL,
  status         TEXT    NOT NULL DEFAULT 'Waiting'
                   CHECK (status IN ('Waiting', 'Called', 'Serving', 'Completed', 'Skipped', 'Cancelled')),
  check_in_time  TEXT    NOT NULL,
  completed_at   TEXT,
  is_demo        INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  UNIQUE (ticket_date, queue_number)
);

-- ---------------------------------------------------------------------------
-- السجل الطبي (لكل كشف)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS medical_records (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id     INTEGER NOT NULL UNIQUE REFERENCES appointments (id) ON DELETE CASCADE,
  patient_id         INTEGER NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id          INTEGER NOT NULL REFERENCES doctors (id) ON DELETE RESTRICT,
  recorded_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  blood_type         TEXT,
  allergies          TEXT,
  chronic_conditions TEXT,
  symptoms           TEXT    NOT NULL CHECK (length(trim(symptoms)) > 0),
  diagnosis          TEXT    NOT NULL CHECK (length(trim(diagnosis)) > 0),
  notes              TEXT,
  is_demo            INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_records_patient ON medical_records (patient_id);

-- ---------------------------------------------------------------------------
-- الروشتة الطبية + بنودها (الأدوية)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescriptions (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id         INTEGER NOT NULL REFERENCES medical_records (id) ON DELETE CASCADE,
  patient_id        INTEGER NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id         INTEGER NOT NULL REFERENCES doctors (id) ON DELETE RESTRICT,
  prescription_date TEXT    NOT NULL,
  notes             TEXT,
  status            TEXT    NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Cancelled')),
  is_demo           INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1))
);

CREATE INDEX IF NOT EXISTS ix_prescriptions_patient ON prescriptions (patient_id);

CREATE TABLE IF NOT EXISTS prescription_items (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  prescription_id INTEGER NOT NULL REFERENCES prescriptions (id) ON DELETE CASCADE,
  position        INTEGER NOT NULL DEFAULT 0,
  name            TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  dosage          TEXT,
  frequency       TEXT,
  duration        TEXT
);

CREATE INDEX IF NOT EXISTS ix_prescription_items ON prescription_items (prescription_id, position);

-- ---------------------------------------------------------------------------
-- الخطة العلاجية
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS treatment_plans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id   INTEGER NOT NULL REFERENCES medical_records (id) ON DELETE CASCADE,
  patient_id  INTEGER NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id   INTEGER NOT NULL REFERENCES doctors (id) ON DELETE RESTRICT,
  description TEXT    NOT NULL CHECK (length(trim(description)) > 0),
  start_date  TEXT    NOT NULL,
  end_date    TEXT,
  status      TEXT    NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Cancelled')),
  is_demo     INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS ix_plans_patient ON treatment_plans (patient_id);

-- ---------------------------------------------------------------------------
-- محتوى الموقع (الإشعارات / الشركاء / الأسئلة الشائعة / آراء المرضى)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  message     TEXT    NOT NULL CHECK (length(trim(message)) > 0),
  target_role TEXT    NOT NULL DEFAULT 'All'
                CHECK (target_role IN ('All', 'Patient', 'Doctor', 'Receptionist', 'Admin')),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS partners (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  tag      TEXT,
  icon     TEXT    NOT NULL DEFAULT 'building-2',
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS faqs (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT    NOT NULL CHECK (length(trim(question)) > 0),
  answer   TEXT    NOT NULL CHECK (length(trim(answer)) > 0),
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS testimonials (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT    NOT NULL,
  role     TEXT,
  tag      TEXT,
  rating   TEXT    NOT NULL DEFAULT '5.0',
  quote    TEXT    NOT NULL CHECK (length(trim(quote)) > 0),
  position INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------------
-- جلسات الدخول (session token مخزن في قاعدة البيانات، والكوكيز فيها التوكن بس)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  expires_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions (user_id);

-- ---------------------------------------------------------------------------
-- بيانات تشغيلية بسيطة (تاريخ آخر تهيئة للبيانات التجريبية)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);
