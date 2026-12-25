// The original lab mid tests, unchanged except for the path to server.js. Run: npm test
// Uses a fresh in-memory database so it never touches clinic.db
process.env.DB_FILE = ':memory:';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { io } = require('socket.io-client');
const { start } = require('../server');

let server, base;
const tokens = {};
const sockets = [];

async function call(method, path, token, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json();
  return { status: res.status, data, headers: res.headers };
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const s = io(base, { auth: { token }, transports: ['websocket'] });
    s.received = [];
    s.onAny((event, payload) => s.received.push({ event, payload }));
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
    sockets.push(s);
  });
}

const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const futureSlot = (hoursAhead) => ({
  doctorName: 'Dr. Test',
  clinic: 'Room 9',
  startTime: new Date(Date.now() + hoursAhead * 3600e3).toISOString(),
  endTime: new Date(Date.now() + (hoursAhead + 0.5) * 3600e3).toISOString(),
});

before(async () => {
  server = await start(0);
  base = `http://localhost:${server.address().port}`;
  for (const [name, email, pass] of [
    ['hamza', 'hamza@cui.edu.pk', 'student123'],
    ['fatima', 'fatima@cui.edu.pk', 'student123'],
    ['staff', 'staff@cui.edu.pk', 'staff123'],
    ['admin', 'admin@cui.edu.pk', 'admin123'],
  ]) {
    tokens[name] = (await call('POST', '/api/auth/login', null, { email, password: pass })).data.token;
  }
});

after(() => {
  sockets.forEach((s) => s.close());
  server.closeAllConnections?.();
  server.close();
});

test('auth: wrong password 401, no token 401, register makes a student', async () => {
  assert.equal((await call('POST', '/api/auth/login', null, { email: 'hamza@cui.edu.pk', password: 'x' })).status, 401);
  assert.equal((await call('GET', '/api/slots')).status, 401);
  const r = await call('POST', '/api/auth/register', null, { name: 'New', email: 'new@cui.edu.pk', password: 'secret1', role: 'admin' });
  assert.equal(r.status, 201);
  assert.equal(r.data.user.role, 'student'); // cannot self-register as admin
});

test('A: students can read but not write clinic slots (403)', async () => {
  assert.equal((await call('GET', '/api/slots', tokens.hamza)).status, 200);
  assert.equal((await call('POST', '/api/slots', tokens.hamza, futureSlot(5))).status, 403);
  assert.equal((await call('PUT', '/api/slots/1', tokens.hamza, futureSlot(5))).status, 403);
  assert.equal((await call('DELETE', '/api/slots/1', tokens.hamza)).status, 403);
});

test('A: staff full CRUD, validation 400, unknown 404', async () => {
  const c = await call('POST', '/api/slots', tokens.staff, futureSlot(48));
  assert.equal(c.status, 201);
  assert.equal(c.headers.get('location'), `/api/slots/${c.data.id}`);
  assert.equal((await call('PUT', `/api/slots/${c.data.id}`, tokens.staff, { ...futureSlot(49), doctorName: 'Dr. New' })).data.doctorName, 'Dr. New');
  assert.equal((await call('POST', '/api/slots', tokens.staff, { ...futureSlot(5), endTime: futureSlot(1).startTime })).status, 400);
  assert.equal((await call('DELETE', `/api/slots/${c.data.id}`, tokens.staff)).status, 204);
  assert.equal((await call('GET', `/api/slots/${c.data.id}`, tokens.staff)).status, 404);
});

test('cache: MISS then HIT, write invalidates', async () => {
  await call('POST', '/api/slots', tokens.staff, futureSlot(30)); // clears cache
  assert.equal((await call('GET', '/api/slots', tokens.hamza)).headers.get('x-cache'), 'MISS');
  assert.equal((await call('GET', '/api/slots', tokens.fatima)).headers.get('x-cache'), 'HIT');
  await call('POST', '/api/slots', tokens.staff, futureSlot(31));
  assert.equal((await call('GET', '/api/slots', tokens.hamza)).headers.get('x-cache'), 'MISS');
});

test('B: booking, 409 slot already taken, live events go to the right people', async () => {
  const hamzaSock = await connect(tokens.hamza);
  const fatimaSock = await connect(tokens.fatima);
  const staffSock = await connect(tokens.staff);

  const slot = (await call('POST', '/api/slots', tokens.staff, futureSlot(10))).data;
  const r1 = await call('POST', '/api/appointments', tokens.hamza, { slotId: slot.id, reason: 'Fever' });
  assert.equal(r1.status, 201);
  assert.equal(r1.data.status, 'pending');

  const r2 = await call('POST', '/api/appointments', tokens.fatima, { slotId: slot.id });
  assert.equal(r2.status, 409);
  assert.equal(r2.data.error, 'Slot already taken');

  assert.equal((await call('GET', `/api/slots/${slot.id}`, tokens.fatima)).data.available, false);
  assert.equal((await call('POST', '/api/appointments', tokens.staff, { slotId: slot.id })).status, 403);

  await wait();
  const names = (s) => s.received.map((e) => e.event);
  assert.ok(names(fatimaSock).includes('slot:taken'), 'everyone sees availability');
  assert.ok(names(hamzaSock).includes('appointment:created'), 'owner gets own booking');
  assert.ok(names(staffSock).includes('appointment:created'), 'staff gets all bookings');
  assert.ok(!names(fatimaSock).includes('appointment:created'), 'other student must NOT get it');

  // staff confirms -> only Hamza (and staff) hear about it
  await call('PATCH', `/api/appointments/${r1.data.id}/status`, tokens.staff, { status: 'confirmed' });
  await wait();
  assert.ok(names(hamzaSock).includes('appointment:updated'));
  assert.ok(!names(fatimaSock).includes('appointment:updated'));
});

test('socket without token is rejected', async () => {
  await assert.rejects(connect('bad-token'));
});

test('B: student sees only own, staff sees all + nested URI', async () => {
  const slot = (await call('POST', '/api/slots', tokens.staff, futureSlot(12))).data;
  const appt = (await call('POST', '/api/appointments', tokens.hamza, { slotId: slot.id })).data;

  const fatimaList = (await call('GET', '/api/appointments', tokens.fatima)).data.data;
  assert.ok(fatimaList.every((a) => a.studentName === 'Fatima'));
  assert.equal((await call('GET', `/api/appointments/${appt.id}`, tokens.fatima)).status, 404);
  assert.equal((await call('PATCH', `/api/appointments/${appt.id}/status`, tokens.fatima, { status: 'cancelled' })).status, 404);
  assert.equal((await call('GET', `/api/appointments/${appt.id}`, tokens.hamza)).status, 200);

  const all = (await call('GET', '/api/appointments', tokens.staff)).data.data;
  assert.ok(all.some((a) => a.studentName === 'Hamza'));
  const nested = await call('GET', `/api/slots/${slot.id}/appointments`, tokens.staff);
  assert.equal(nested.status, 200);
  assert.equal(nested.data.data[0].id, appt.id);
  assert.equal((await call('GET', `/api/slots/${slot.id}/appointments`, tokens.hamza)).status, 403);
});

test('B: status moves forward only', async () => {
  const slot = (await call('POST', '/api/slots', tokens.staff, futureSlot(14))).data;
  const appt = (await call('POST', '/api/appointments', tokens.hamza, { slotId: slot.id })).data;
  const set = (tok, status) => call('PATCH', `/api/appointments/${appt.id}/status`, tok, { status });

  assert.equal((await set(tokens.hamza, 'confirmed')).status, 403); // student cannot confirm
  assert.equal((await set(tokens.staff, 'completed')).status, 409); // cannot skip confirmed
  assert.equal((await set(tokens.staff, 'confirmed')).status, 200);
  assert.equal((await set(tokens.staff, 'pending')).status, 409);   // no going back
  assert.equal((await set(tokens.staff, 'completed')).status, 200);
  assert.equal((await set(tokens.staff, 'cancelled')).status, 409); // completed is final
  assert.equal((await call('DELETE', `/api/slots/${slot.id}`, tokens.staff)).status, 409); // slot still taken
});

test('B: cancel frees the slot (slot:freed) and it can be booked again', async () => {
  const sock = await connect(tokens.fatima);
  const slot = (await call('POST', '/api/slots', tokens.staff, futureSlot(16))).data;
  const appt = (await call('POST', '/api/appointments', tokens.hamza, { slotId: slot.id })).data;
  assert.equal((await call('PATCH', `/api/appointments/${appt.id}/status`, tokens.hamza, { status: 'cancelled' })).status, 200);
  await wait();
  assert.ok(sock.received.some((e) => e.event === 'slot:freed' && e.payload.slotId === slot.id));
  assert.equal((await call('POST', '/api/appointments', tokens.fatima, { slotId: slot.id })).status, 201);
});

test('admin: only admin manages users', async () => {
  assert.equal((await call('GET', '/api/users', tokens.staff)).status, 403);
  const list = await call('GET', '/api/users', tokens.admin);
  assert.equal(list.status, 200);
  const newUser = list.data.data.find((u) => u.email === 'new@cui.edu.pk');
  assert.equal((await call('PATCH', `/api/users/${newUser.id}/role`, tokens.admin, { role: 'staff' })).data.role, 'staff');
});
