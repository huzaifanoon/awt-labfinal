// Checks the /api/v1 contract from the lab final paper.
process.env.DB_FILE = ':memory:';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('../server');

let server, base, student, staff;

async function call(method, path, token, body) {
  const res = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json(), headers: res.headers };
}

before(async () => {
  server = await start(0);
  base = `http://localhost:${server.address().port}`;
  const login = (username) => call('POST', '/auth/login', null, { username, password: 'pass1234' });
  student = (await login('student1')).data.accessToken;
  staff = (await login('staff1')).data.accessToken;
});
after(() => {
  server.closeAllConnections();
  server.close();
});

test('login returns accessToken and role, 401 for a wrong password, 422 when empty', async () => {
  const ok = await call('POST', '/auth/login', null, { username: 'staff1', password: 'pass1234' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.role, 'staff');
  assert.equal((await call('POST', '/auth/login', null, { username: 'staff1', password: 'x' })).status, 401);
  assert.equal((await call('POST', '/auth/login', null, {})).status, 422);
});

test('resources are public, paginated and searchable', async () => {
  const page = await call('GET', '/resources?page=2&limit=5');
  assert.deepEqual(page.data.meta, { page: 2, limit: 5, total: 24, totalPages: 5 });
  assert.equal(page.data.data.length, 5);
  assert.equal((await call('GET', '/resources?q=dental')).data.meta.total, 4);
  assert.equal((await call('GET', '/resources?page=0')).status, 422);
  assert.equal((await call('GET', '/resources/1')).data.data.department, 'General');
  assert.equal((await call('GET', '/resources/unknown')).status, 404);
});

test('booking: 201, 409 when taken, 422 when invalid, 401 and 403', async () => {
  const body = { resourceId: '1', reason: 'Fever for two days' };
  assert.equal((await call('POST', '/bookings', student, body)).status, 201);
  const taken = await call('POST', '/bookings', student, body);
  assert.equal(taken.status, 409);
  assert.equal(taken.data.error, 'Slot already taken');
  assert.equal((await call('GET', '/resources/1')).data.data.available, false);
  assert.equal((await call('POST', '/bookings', student, { resourceId: '3', reason: 'x' })).status, 422);
  assert.equal((await call('POST', '/bookings', student, { resourceId: '999', reason: 'Fever' })).status, 422);
  assert.equal((await call('POST', '/bookings', null, body)).status, 401);
  assert.equal((await call('POST', '/bookings', staff, body)).status, 403);
  assert.equal((await call('GET', '/bookings/mine', student)).data.data.length, 1);
  assert.equal((await call('GET', '/bookings/mine', staff)).status, 403);
});

test('status: staff only and forward only', async () => {
  assert.equal((await call('GET', '/bookings', student)).status, 403);
  const { id } = (await call('GET', '/bookings', staff)).data.data.find((b) => b.status === 'pending');
  const set = (token, status) => call('PATCH', `/bookings/${id}/status`, token, { status });
  assert.equal((await set(student, 'confirmed')).status, 403);
  assert.equal((await set(staff, 'completed')).status, 409);
  assert.equal((await set(staff, 'confirmed')).status, 200);
  assert.equal((await set(staff, 'pending')).status, 409);
  assert.equal((await set(staff, 'wrong')).status, 422);
  assert.equal((await call('PATCH', '/bookings/999/status', staff, { status: 'confirmed' })).status, 404);
});

test('the correlation id is sent back', async () => {
  const res = await fetch(`${base}/api/health`, { headers: { 'x-correlation-id': 'exam-FA23-BCS-113' } });
  assert.equal(res.headers.get('x-correlation-id'), 'exam-FA23-BCS-113');
});

test('two bookings for one slot at the same moment: one 201 and one 409', async () => {
  const body = { resourceId: '12', reason: 'Skin rash on my arm' };
  const results = await Promise.all([1, 2, 3].map(() => call('POST', '/bookings', student, body)));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
});
