// /api/slots  -> Resource A: Clinic Slot
// Everyone logged in can READ (cached). Only staff/admin can create/update/delete.
const express = require('express');
const { db, SLOT_SELECT, APPOINTMENT_SELECT, toSlot, toAppointment, now } = require('../db');
const { authenticate, authorize } = require('../auth');
const { cacheSlots, invalidateSlots } = require('../cache');
const realtime = require('../realtime');

const router = express.Router();
router.use(authenticate);

const findSlot = async (id) => toSlot(await db.get(`${SLOT_SELECT} WHERE s.id = ?`, id));

// Check body for POST / PUT. Returns { error } or { data }.
function validateSlot(body = {}) {
  const { doctorName, clinic, startTime, endTime } = body;
  if (!doctorName || !clinic || !startTime || !endTime) {
    return { error: 'doctorName, clinic, startTime and endTime are required' };
  }
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (isNaN(start) || isNaN(end)) return { error: 'startTime/endTime must be valid dates (ISO 8601)' };
  if (end <= start) return { error: 'endTime must be after startTime' };
  return { data: { doctorName, clinic, startTime: start.toISOString(), endTime: end.toISOString() } };
}

// GET /api/slots?available=true   (most frequent read -> cached)
router.get('/', cacheSlots, async (req, res) => {
  let rows = (await db.all(`${SLOT_SELECT} ORDER BY s.start_time`)).map(toSlot);
  if (req.query.available === 'true') rows = rows.filter((s) => s.available);
  if (req.query.available === 'false') rows = rows.filter((s) => !s.available);
  res.json({ data: rows, count: rows.length });
});

// GET /api/slots/:id   (cached)
router.get('/:id', cacheSlots, async (req, res) => {
  const slot = await findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Clinic slot not found' });
  res.json(slot);
});

// POST /api/slots   (staff, admin)
router.post('/', authorize('staff', 'admin'), async (req, res) => {
  const { error, data } = validateSlot(req.body);
  if (error) return res.status(400).json({ error });

  const info = await db.run('INSERT INTO clinic_slots (doctor_name, clinic, start_time, end_time, created_by) VALUES (?, ?, ?, ?, ?)', data.doctorName, data.clinic, data.startTime, data.endTime, req.user.id);
  const slot = await findSlot(info.lastInsertRowid);

  invalidateSlots();
  realtime.slotsChanged('created', slot);
  res.status(201).location(`/api/slots/${slot.id}`).json(slot);
});

// PUT /api/slots/:id   (staff, admin) - full update
router.put('/:id', authorize('staff', 'admin'), async (req, res) => {
  if (!(await findSlot(req.params.id))) return res.status(404).json({ error: 'Clinic slot not found' });
  const { error, data } = validateSlot(req.body);
  if (error) return res.status(400).json({ error });

  await db.run('UPDATE clinic_slots SET doctor_name = ?, clinic = ?, start_time = ?, end_time = ?, updated_at = ? WHERE id = ?', data.doctorName, data.clinic, data.startTime, data.endTime, now(), req.params.id);
  const slot = await findSlot(req.params.id);

  invalidateSlots();
  realtime.slotsChanged('updated', slot);
  res.json(slot);
});

// DELETE /api/slots/:id   (staff, admin)
router.delete('/:id', authorize('staff', 'admin'), async (req, res) => {
  const slot = await findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Clinic slot not found' });
  if (!slot.available) {
    return res.status(409).json({ error: 'Slot already taken - cancel the appointment first' });
  }
  await db.run("DELETE FROM appointments WHERE slot_id = ? AND status = 'cancelled'", slot.id);
  await db.run('DELETE FROM clinic_slots WHERE id = ?', slot.id);

  invalidateSlots();
  realtime.slotsChanged('deleted', { id: slot.id });
  res.status(204).end();
});

// GET /api/slots/:id/appointments   (nested URI - staff, admin)
router.get('/:id/appointments', authorize('staff', 'admin'), async (req, res) => {
  if (!(await findSlot(req.params.id))) return res.status(404).json({ error: 'Clinic slot not found' });
  const rows = (await db.all(`${APPOINTMENT_SELECT} WHERE a.slot_id = ? ORDER BY a.created_at DESC`, req.params.id))
    .map(toAppointment);
  res.json({ data: rows, count: rows.length });
});

module.exports = router;
