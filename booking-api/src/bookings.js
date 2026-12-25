// Booking rules, shared by the midterm routes (/api) and the final exam routes (/api/v1).
// Both functions return { status, error } or { status, appointment }.
const { db, NEXT_STATUS, SLOT_SELECT, APPOINTMENT_SELECT, toSlot, toAppointment, now } = require('./db');
const { invalidateSlots } = require('./cache');
const realtime = require('./realtime');

const findSlot = (id) => toSlot(db.prepare(`${SLOT_SELECT} WHERE s.id = ?`).get(id));
const findAppointment = (id) => toAppointment(db.prepare(`${APPOINTMENT_SELECT} WHERE a.id = ?`).get(id));

function bookSlot(studentId, slotId, reason) {
  const slot = findSlot(slotId);
  if (!slot) return { status: 404, error: 'Clinic slot not found' };
  if (new Date(slot.startTime) <= new Date()) return { status: 422, error: 'This slot has already started' };
  if (!slot.available) return { status: 409, error: 'Slot already taken' };

  let info;
  try {
    info = db
      .prepare("INSERT INTO appointments (slot_id, student_id, reason, status) VALUES (?, ?, ?, 'pending')")
      .run(slot.id, studentId, reason);
  } catch (err) {
    // Two students clicked at the same moment: the UNIQUE index rejects the 2nd one.
    if (String(err.message).includes('UNIQUE')) return { status: 409, error: 'Slot already taken' };
    throw err;
  }

  const appointment = findAppointment(info.lastInsertRowid);
  invalidateSlots();                                      // availability changed -> clear cache
  realtime.slotTaken(slot.id);                            // everyone
  realtime.appointmentEvent('appointment:created', appointment); // owner + staff
  return { status: 201, appointment };
}

function changeStatus(appt, target) {
  if (!NEXT_STATUS[appt.status].includes(target)) {
    return { status: 409, error: `Cannot change status from ${appt.status} to ${target}` };
  }
  db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(target, now(), appt.id);
  const appointment = findAppointment(appt.id);

  if (target === 'cancelled') {
    invalidateSlots();
    realtime.slotFreed(appt.slotId); // slot is bookable again -> tell everyone
  }
  realtime.appointmentEvent('appointment:updated', appointment);
  return { status: 200, appointment };
}

module.exports = { findSlot, findAppointment, bookSlot, changeStatus };
