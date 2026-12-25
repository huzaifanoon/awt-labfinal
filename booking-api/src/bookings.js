// Booking rules, shared by the midterm routes (/api) and the final exam routes (/api/v1).
// Both functions return { status, error } or { status, appointment }.
const { db, NEXT_STATUS, SLOT_SELECT, APPOINTMENT_SELECT, toSlot, toAppointment, now } = require('./db');
const { invalidateSlots } = require('./cache');
const realtime = require('./realtime');

const findSlot = async (id) => toSlot(await db.get(`${SLOT_SELECT} WHERE s.id = ?`, id));
const findAppointment = async (id) => toAppointment(await db.get(`${APPOINTMENT_SELECT} WHERE a.id = ?`, id));

async function bookSlot(studentId, slotId, reason) {
  const slot = await findSlot(slotId);
  if (!slot) return { status: 404, error: 'Clinic slot not found' };
  if (new Date(slot.startTime) <= new Date()) return { status: 422, error: 'This slot has already started' };
  if (!slot.available) return { status: 409, error: 'Slot already taken' };

  let info;
  try {
    info = await db.run(
      "INSERT INTO appointments (slot_id, student_id, reason, status) VALUES (?, ?, ?, 'pending')",
      slot.id, studentId, reason
    );
  } catch (err) {
    // Two students clicked at the same moment: the UNIQUE index rejects the 2nd one.
    if (String(err.message).includes('UNIQUE')) return { status: 409, error: 'Slot already taken' };
    throw err;
  }

  const appointment = await findAppointment(info.lastInsertRowid);
  invalidateSlots();                                      // availability changed -> clear cache
  realtime.slotTaken(slot.id);                            // everyone
  realtime.appointmentEvent('appointment:created', appointment); // owner + staff
  return { status: 201, appointment };
}

async function changeStatus(appt, target) {
  if (!NEXT_STATUS[appt.status].includes(target)) {
    return { status: 409, error: `Cannot change status from ${appt.status} to ${target}` };
  }
  // The old status is checked again here, in case someone else changed it a moment ago.
  const { changes } = await db.run(
    'UPDATE appointments SET status = ?, updated_at = ? WHERE id = ? AND status = ?',
    target, now(), appt.id, appt.status
  );
  if (changes === 0) return { status: 409, error: 'This appointment was just changed by someone else' };
  const appointment = await findAppointment(appt.id);

  if (target === 'cancelled') {
    invalidateSlots();
    realtime.slotFreed(appt.slotId); // slot is bookable again -> tell everyone
  }
  realtime.appointmentEvent('appointment:updated', appointment);
  return { status: 200, appointment };
}

module.exports = { findSlot, findAppointment, bookSlot, changeStatus };
