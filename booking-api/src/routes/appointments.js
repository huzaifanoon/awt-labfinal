// /api/appointments  -> Resource B: Appointment
const express = require('express');
const { db, NEXT_STATUS, APPOINTMENT_SELECT, toAppointment } = require('../db');
const { authenticate, authorize } = require('../auth');
const { findAppointment, bookSlot, changeStatus } = require('../bookings');

const router = express.Router();
router.use(authenticate);

const isStaff = (user) => user.role === 'staff' || user.role === 'admin';

// POST /api/appointments   (student books a slot)
router.post('/', authorize('student'), async (req, res) => {
  const slotId = Number(req.body?.slotId);
  const reason = String(req.body?.reason || '').slice(0, 300);
  if (!slotId) return res.status(400).json({ error: 'slotId is required' });

  const { status, error, appointment } = await bookSlot(req.user.id, slotId, reason);
  if (error) return res.status(status).json({ error });
  res.status(status).location(`/api/appointments/${appointment.id}`).json(appointment);
});

// GET /api/appointments   student -> own only, staff/admin -> all (?status=pending)
router.get('/', async (req, res) => {
  let sql = APPOINTMENT_SELECT + ' WHERE 1 = 1';
  const params = [];
  if (!isStaff(req.user)) {
    sql += ' AND a.student_id = ?';
    params.push(req.user.id);
  }
  if (req.query.status) {
    sql += ' AND a.status = ?';
    params.push(req.query.status);
  }
  const rows = (await db.all(sql + ' ORDER BY a.created_at DESC', ...params)).map(toAppointment);
  res.json({ data: rows, count: rows.length });
});

// GET /api/appointments/:id   owner or staff
router.get('/:id', async (req, res) => {
  const appt = await findAppointment(req.params.id);
  // Not yours = 404 (we do not even reveal that the id exists)
  if (!appt || (!isStaff(req.user) && appt.studentId !== req.user.id)) {
    return res.status(404).json({ error: 'Appointment not found' });
  }
  res.json(appt);
});

// PATCH /api/appointments/:id/status   body: { "status": "confirmed" }
//   student: may only set "cancelled" on their OWN appointment
//   staff/admin: confirmed | completed | cancelled
router.patch('/:id/status', async (req, res) => {
  const target = req.body?.status;
  const appt = await findAppointment(req.params.id);
  if (!appt || (!isStaff(req.user) && appt.studentId !== req.user.id)) {
    return res.status(404).json({ error: 'Appointment not found' });
  }
  if (!Object.keys(NEXT_STATUS).includes(target)) {
    return res.status(400).json({ error: 'status must be pending, confirmed, completed or cancelled' });
  }
  if (!isStaff(req.user) && target !== 'cancelled') {
    return res.status(403).json({ error: 'Students can only cancel their appointment' });
  }
  const { status, error, appointment } = await changeStatus(appt, target);
  if (error) return res.status(status).json({ error });
  res.json(appointment);
});

module.exports = router;
