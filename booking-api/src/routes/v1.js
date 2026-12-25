// /api/v1 -> the endpoints given in the lab final paper, on top of the midterm database and rules.
const express = require('express');
const bcrypt = require('bcryptjs');
const { db, NEXT_STATUS, SLOT_SELECT, APPOINTMENT_SELECT, toSlot, toAppointment, toUser, now } = require('../db');
const { signToken, authenticate, authorize } = require('../auth');
const { findSlot, findAppointment, bookSlot, changeStatus } = require('../bookings');

const router = express.Router();

const ABOUT = {
  General: 'Fever, flu, stomach problems, medical certificates and first check-ups.',
  Dental: 'Tooth pain, fillings, cleaning and wisdom tooth checks.',
  Eye: 'Eyesight tests, screen strain, redness and prescription renewals.',
  Physiotherapy: 'Sports injuries, back and neck pain, and recovery exercises.',
  Counselling: 'Private talks about stress, exams, sleep and settling in on campus.',
  Skin: 'Acne, allergies, rashes and hair or scalp concerns.',
};

// "Dental - Room G-11" -> department "Dental", room "G-11"
function toResource(slot) {
  const [department, room = ''] = slot.clinic.split(' - Room ');
  return {
    id: String(slot.id),
    clinician: slot.doctorName,
    department,
    room,
    about: ABOUT[department] || `Appointments at ${slot.clinic}.`,
    startsAt: slot.startTime,
    endsAt: slot.endTime,
    available: slot.available && slot.startTime > now(),
  };
}

const toBooking = (a) => ({
  id: String(a.id),
  reason: a.reason,
  status: a.status,
  createdAt: a.createdAt,
  resource: toResource({ ...a.slot, id: a.slotId, available: a.status === 'cancelled' }),
});

// Whole number from the query string, the fallback when missing, or null when not valid
function wholeNumber(value, fallback, max) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
}

// Midterm accounts use an email, so "student1" means student1@cui.edu.pk
router.post('/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(422).json({ error: 'username and password are required' });
  }
  const name = username.trim().toLowerCase();
  const email = name.includes('@') ? name : `${name}@cui.edu.pk`;
  const row = await db.get('SELECT * FROM users WHERE email = ?', email);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Wrong username or password' });
  }
  const user = toUser(row);
  res.json({ accessToken: signToken(user), user: { id: String(user.id), username: name, name: user.name, role: user.role } });
});

router.get('/resources', async (req, res) => {
  const page = wholeNumber(req.query.page, 1, 100_000);
  const limit = wholeNumber(req.query.limit, 6, 100);
  if (!page || !limit) return res.status(422).json({ error: 'page and limit must be whole numbers (limit up to 100)' });
  const q = String(req.query.q || '').trim().toLowerCase();

  const found = (await db.all(`${SLOT_SELECT} WHERE s.start_time > ? ORDER BY s.start_time, s.id`, now()))
    .map((r) => toResource(toSlot(r)))
    .filter((s) => [s.clinician, s.department, s.room].some((v) => v.toLowerCase().includes(q)));
  res.json({
    data: found.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: found.length, totalPages: Math.max(1, Math.ceil(found.length / limit)) },
  });
});

router.get('/resources/:id', async (req, res) => {
  const slot = await findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Clinic slot not found' });
  res.json({ data: toResource(slot) });
});

router.post('/bookings', authenticate, authorize('student'), async (req, res) => {
  const slotId = Number(req.body?.resourceId);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!Number.isInteger(slotId) || !(await findSlot(slotId))) return res.status(422).json({ error: 'Choose a valid clinic slot' });
  if (reason.length < 5 || reason.length > 200) {
    return res.status(422).json({ error: 'Reason must be 5 to 200 characters' });
  }
  const { status, error, appointment } = await bookSlot(req.user.id, slotId, reason);
  if (error) return res.status(status).json({ error });
  req.log.info({ bookingId: appointment.id, slotId }, 'appointment created');
  res.status(status).json({ data: toBooking(appointment) });
});

router.get('/bookings/mine', authenticate, authorize('student'), async (req, res) => {
  const rows = await db.all(`${APPOINTMENT_SELECT} WHERE a.student_id = ? ORDER BY a.created_at DESC, a.id DESC`, req.user.id);
  res.json({ data: rows.map((r) => toBooking(toAppointment(r))) });
});

// Not in the paper's table: the staff desk needs a list before it can change a status.
// The midterm already had this as GET /api/appointments for staff.
router.get('/bookings', authenticate, authorize('staff'), async (req, res) => {
  const rows = (await db.all(`${APPOINTMENT_SELECT} ORDER BY a.created_at DESC, a.id DESC`)).map(toAppointment);
  res.json({ data: rows.map((a) => ({ ...toBooking(a), student: a.studentName })) });
});

router.patch('/bookings/:id/status', authenticate, authorize('staff'), async (req, res) => {
  const target = req.body?.status;
  if (!Object.keys(NEXT_STATUS).includes(target)) {
    return res.status(422).json({ error: 'status must be pending, confirmed, completed or cancelled' });
  }
  const appt = await findAppointment(req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  const { status, error, appointment } = await changeStatus(appt, target);
  if (error) return res.status(status).json({ error });
  req.log.info({ bookingId: appointment.id, status: target }, 'appointment status changed');
  res.json({ data: toBooking(appointment) });
});

module.exports = router;
