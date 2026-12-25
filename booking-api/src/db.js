// Database layer: SQLite through libSQL.
//   locally  -> the file clinic.db (or DB_FILE)
//   Vercel   -> Turso, one hosted database that every running copy of the API shares
// Tables: users, clinic_slots (resource A), appointments (resource B).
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

function connect() {
  const { DB_FILE, TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, VERCEL } = process.env;
  if (!DB_FILE && TURSO_DATABASE_URL) {
    const { createClient } = require('@libsql/client/web');
    return createClient({ url: TURSO_DATABASE_URL, authToken: TURSO_AUTH_TOKEN });
  }
  if (VERCEL && !DB_FILE) throw new Error('TURSO_DATABASE_URL must be set on Vercel');
  const { createClient } = require('@libsql/client');
  const file = DB_FILE || 'clinic.db';
  return createClient({ url: file === ':memory:' ? file : `file:${file}` });
}

const client = connect();

// Small helpers, so the routes read like the midterm version.
const db = {
  all: async (sql, ...args) => (await client.execute({ sql, args })).rows,
  get: async (sql, ...args) => (await client.execute({ sql, args })).rows[0],
  run: async (sql, ...args) => {
    const result = await client.execute({ sql, args });
    return { changes: result.rowsAffected, lastInsertRowid: Number(result.lastInsertRowid) };
  },
};

const SCHEMA = `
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

  -- A doctor cannot have two slots that start at the same time.
  CREATE UNIQUE INDEX IF NOT EXISTS one_slot_per_doctor_and_time ON clinic_slots(doctor_name, start_time);
`;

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

// ---------- demo data ----------
const STAFF_ID = 2;
const FATIMA_ID = 4;

const DOCTORS = [
  ['Dr. Ayesha Khan', 'General - Room G-04'],
  ['Dr. Bilal Ahmed', 'Dental - Room G-11'],
  ['Dr. Sana Malik', 'Eye - Room F-02'],
  ['Hamid Iqbal', 'Physiotherapy - Room F-07'],
  ['Mahnoor Siddiqui', 'Counselling - Room S-03'],
  ['Dr. Usman Farooq', 'Skin - Room S-09'],
];
const START_MINUTES = [9 * 60, 10 * 60 + 30, 12 * 60, 14 * 60 + 30]; // after midnight in Pakistan
const DAYS_AHEAD = 4;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PKT = 5 * 60 * MINUTE; // UTC+5, whatever time zone the server uses

// One slot per doctor for each of the next working days. Slots that already exist are left alone.
async function addUpcomingSlots() {
  const statements = [];
  let day = Math.floor((Date.now() + PKT) / DAY); // today in Pakistan, as a day number
  for (let added = 0; added < DAYS_AHEAD; ) {
    day += 1;
    const weekday = new Date(day * DAY).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    added += 1;
    DOCTORS.forEach(([doctor, clinic], i) => {
      const start = day * DAY - PKT + START_MINUTES[(i + day) % START_MINUTES.length] * MINUTE;
      statements.push({
        sql: 'INSERT OR IGNORE INTO clinic_slots (doctor_name, clinic, start_time, end_time, created_by) VALUES (?, ?, ?, ?, ?)',
        args: [doctor, clinic, new Date(start).toISOString(), new Date(start + 20 * MINUTE).toISOString(), STAFF_ID],
      });
    });
  }
  await client.batch(statements, 'write');
}

// Fixed ids and OR IGNORE: two copies of the API may start on an empty database at the same moment.
async function seed() {
  const { n } = await db.get('SELECT COUNT(*) AS n FROM users');
  if (n > 0) return addUpcomingSlots();

  const users = [
    ['Admin', 'admin@cui.edu.pk', 'admin123', 'admin'],
    ['Clinic Staff', 'staff@cui.edu.pk', 'staff123', 'staff'],
    ['Hamza', 'hamza@cui.edu.pk', 'student123', 'student'],
    ['Fatima', 'fatima@cui.edu.pk', 'student123', 'student'],
    // Test users from the lab final paper
    ['Student One', 'student1@cui.edu.pk', 'pass1234', 'student'],
    ['Staff One', 'staff1@cui.edu.pk', 'pass1234', 'staff'],
  ];
  await client.batch(
    users.map(([name, email, password, role], i) => ({
      sql: 'INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      args: [i + 1, name, email, bcrypt.hashSync(password, 10), role],
    })),
    'write'
  );
  await addUpcomingSlots();

  // Some slots start out taken, so the 409 rule can be seen straight away.
  const appointments = [
    [2, 'Tooth pain on the left side since Monday', 'pending'],
    [5, 'Trouble sleeping before exams', 'confirmed'],
    [10, 'Knee pain after a football match', 'pending'],
  ];
  await client.batch(
    appointments.map(([slotId, reason, status], i) => ({
      sql: 'INSERT OR IGNORE INTO appointments (id, slot_id, student_id, reason, status) VALUES (?, ?, ?, ?, ?)',
      args: [i + 1, slotId, FATIMA_ID, reason, status],
    })),
    'write'
  );
}

// Prepares the database before the first request, and adds new slots once an hour.
let prepared = null;
let preparedAt = 0;
function ready() {
  if (!prepared || Date.now() - preparedAt > 60 * MINUTE) {
    const first = !prepared;
    preparedAt = Date.now();
    prepared = (first ? client.executeMultiple(SCHEMA) : Promise.resolve()).then(seed).catch((err) => {
      prepared = null; // try again on the next request
      throw err;
    });
  }
  return prepared;
}

module.exports = { db, ready, NEXT_STATUS, SLOT_SELECT, APPOINTMENT_SELECT, toUser, toSlot, toAppointment, now };
