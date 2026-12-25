// Database layer: SQLite (built into Node 22.5+, no install needed).
// Tables: users, clinic_slots (resource A), appointments (resource B).
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

// Appointment status flow. Forward only. Cancel is allowed before "completed".
//   pending -> confirmed -> completed
//   pending / confirmed -> cancelled
const NEXT_STATUS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

// On Vercel only /tmp can be written, and it is emptied when the instance stops.
const db = new DatabaseSync(process.env.DB_FILE || (process.env.VERCEL ? '/tmp/clinic.db' : 'clinic.db'));

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('student', 'staff', 'admin')),
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS clinic_slots (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    doctor_name TEXT NOT NULL,
    clinic      TEXT NOT NULL,
    start_time  TEXT NOT NULL,
    end_time    TEXT NOT NULL,
    created_by  INTEGER NOT NULL REFERENCES users(id),
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CHECK (end_time > start_time)
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id    INTEGER NOT NULL REFERENCES clinic_slots(id),
    student_id INTEGER NOT NULL REFERENCES users(id),
    reason     TEXT NOT NULL DEFAULT '',
    status     TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  -- THE 409 RULE, enforced by the database itself:
  -- a slot can have only ONE appointment that is not cancelled.
  -- Even if two requests arrive at the same time, the second insert fails.
  CREATE UNIQUE INDEX IF NOT EXISTS one_active_appointment_per_slot
    ON appointments(slot_id) WHERE status <> 'cancelled';

  CREATE INDEX IF NOT EXISTS idx_appointments_student ON appointments(student_id);
  CREATE INDEX IF NOT EXISTS idx_slots_start ON clinic_slots(start_time);
`);

// ---------- row -> JSON helpers (snake_case in DB, camelCase in API) ----------
function toUser(r) {
  return r && { id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at };
}

function toSlot(r) {
  return r && {
    id: r.id,
    doctorName: r.doctor_name,
    clinic: r.clinic,
    startTime: r.start_time,
    endTime: r.end_time,
    available: r.available === 1,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toAppointment(r) {
  return r && {
    id: r.id,
    slotId: r.slot_id,
    studentId: r.student_id,
    studentName: r.student_name,
    reason: r.reason,
    status: r.status,
    slot: { doctorName: r.doctor_name, clinic: r.clinic, startTime: r.start_time, endTime: r.end_time },
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// "available" is never stored; it is calculated, so it can never go out of sync.
const SLOT_SELECT = `
  SELECT s.*,
    NOT EXISTS (SELECT 1 FROM appointments a
                WHERE a.slot_id = s.id AND a.status <> 'cancelled') AS available
  FROM clinic_slots s`;

const APPOINTMENT_SELECT = `
  SELECT a.*, u.name AS student_name,
         s.doctor_name, s.clinic, s.start_time, s.end_time
  FROM appointments a
  JOIN users u        ON u.id = a.student_id
  JOIN clinic_slots s ON s.id = a.slot_id`;

const now = () => new Date().toISOString();

// ---------- seed demo data (only when the database is empty) ----------
function seed() {
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (count > 0) return;

  const addUser = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
  const hash = (p) => bcrypt.hashSync(p, 10);
  addUser.run('Admin', 'admin@cui.edu.pk', hash('admin123'), 'admin');
  const staffId = Number(addUser.run('Clinic Staff', 'staff@cui.edu.pk', hash('staff123'), 'staff').lastInsertRowid);
  addUser.run('Hamza', 'hamza@cui.edu.pk', hash('student123'), 'student');
  const fatimaId = Number(addUser.run('Fatima', 'fatima@cui.edu.pk', hash('student123'), 'student').lastInsertRowid);
  // Test users from the lab final paper
  addUser.run('Student One', 'student1@cui.edu.pk', hash('pass1234'), 'student');
  addUser.run('Staff One', 'staff1@cui.edu.pk', hash('pass1234'), 'staff');

  const addSlot = db.prepare(
    'INSERT INTO clinic_slots (doctor_name, clinic, start_time, end_time, created_by) VALUES (?, ?, ?, ?, ?)'
  );
  const doctors = [
    ['Dr. Ayesha Khan', 'General - Room G-04'],
    ['Dr. Bilal Ahmed', 'Dental - Room G-11'],
    ['Dr. Sana Malik', 'Eye - Room F-02'],
    ['Hamid Iqbal', 'Physiotherapy - Room F-07'],
    ['Mahnoor Siddiqui', 'Counselling - Room S-03'],
    ['Dr. Usman Farooq', 'Skin - Room S-09'],
  ];
  const times = [9 * 60, 10 * 60 + 30, 12 * 60, 14 * 60 + 30]; // minutes after midnight in Pakistan
  nextWorkingDays(times.length).forEach((midnight, d) => {
    doctors.forEach(([doctor, clinic], i) => {
      const start = midnight + times[(i + d) % times.length] * 60_000;
      addSlot.run(doctor, clinic, new Date(start).toISOString(), new Date(start + 20 * 60_000).toISOString(), staffId);
    });
  });

  // Some slots start out taken, so the 409 rule can be seen straight away.
  const addAppointment = db.prepare('INSERT INTO appointments (slot_id, student_id, reason, status) VALUES (?, ?, ?, ?)');
  addAppointment.run(2, fatimaId, 'Tooth pain on the left side since Monday', 'pending');
  addAppointment.run(5, fatimaId, 'Trouble sleeping before exams', 'confirmed');
  addAppointment.run(10, fatimaId, 'Knee pain after a football match', 'pending');
}

// The next working days as midnight in Pakistan (UTC+5), whatever time zone the server uses.
function nextWorkingDays(count) {
  const DAY = 24 * 60 * 60_000;
  const PKT = 5 * 60 * 60_000;
  const days = [];
  let day = Math.floor((Date.now() + PKT) / DAY) * DAY;
  while (days.length < count) {
    day += DAY;
    const weekday = new Date(day).getUTCDay();
    if (weekday !== 0 && weekday !== 6) days.push(day - PKT);
  }
  return days;
}
seed();

module.exports = { db, NEXT_STATUS, SLOT_SELECT, APPOINTMENT_SELECT, toUser, toSlot, toAppointment, now };
