// /api/users  -> admin only: list users and change roles (e.g. make someone staff)
const express = require('express');
const { db, toUser } = require('../db');
const { authenticate, authorize } = require('../auth');

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY id').all().map(toUser);
  res.json({ data: rows, count: rows.length });
});

router.patch('/:id/role', (req, res) => {
  const { role } = req.body || {};
  if (!['student', 'staff', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'role must be student, staff or admin' });
  }
  const info = db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'User not found' });
  res.json(toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id)));
});

module.exports = router;
