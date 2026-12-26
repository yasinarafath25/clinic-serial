-- Clinic serial system — D1 (SQLite) schema. Safe to run again.

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS doctors (
  id                  TEXT PRIMARY KEY,
  name_bn             TEXT NOT NULL,
  name_en             TEXT NOT NULL,
  specialty_bn        TEXT NOT NULL,
  specialty_en        TEXT NOT NULL,
  degrees             TEXT NOT NULL DEFAULT '',
  photo_url           TEXT NOT NULL DEFAULT '',
  fee                 INTEGER NOT NULL DEFAULT 500,
  days                TEXT NOT NULL DEFAULT '0,1,2,3,4,6', -- weekdays the doctor sits (0 = Sunday … 6 = Saturday)
  start_time          TEXT NOT NULL DEFAULT '17:00',       -- HH:MM, Bangladesh time
  minutes_per_patient INTEGER NOT NULL DEFAULT 10,
  daily_limit         INTEGER NOT NULL DEFAULT 30,
  room                TEXT NOT NULL DEFAULT '',
  active              INTEGER NOT NULL DEFAULT 1,
  sort                INTEGER NOT NULL DEFAULT 0
);

-- Days a doctor does not sit (leave, holiday).
CREATE TABLE IF NOT EXISTS leaves (
  doctor_id TEXT NOT NULL,
  date      TEXT NOT NULL, -- YYYY-MM-DD
  note      TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (doctor_id, date)
);

-- status: waiting → called → done, or absent / cancelled
CREATE TABLE IF NOT EXISTS bookings (
  id           TEXT PRIMARY KEY,
  code         TEXT NOT NULL UNIQUE,
  doctor_id    TEXT NOT NULL,
  date         TEXT NOT NULL,
  serial       INTEGER NOT NULL,
  patient_name TEXT NOT NULL,
  phone        TEXT NOT NULL,
  age          INTEGER,
  gender       TEXT NOT NULL DEFAULT '',
  problem      TEXT NOT NULL DEFAULT '',
  source       TEXT NOT NULL DEFAULT 'online', -- online | counter | demo
  status       TEXT NOT NULL DEFAULT 'waiting',
  called_at    TEXT,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (doctor_id, date, serial)
);
CREATE INDEX IF NOT EXISTS idx_bookings_day   ON bookings (date, doctor_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings (phone, date);

CREATE TABLE IF NOT EXISTS admins (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  pass_hash  TEXT NOT NULL,
  salt       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
