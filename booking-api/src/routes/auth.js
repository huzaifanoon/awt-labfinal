// /api/auth  -> register (students only), login, me
const express = require('express');
const bcrypt = require('bcryptjs');
const { db, toUser } = require('../db');
const { signToken, authenticate } = require('../auth');

const router = express.Router();

router.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'name, email and password (min 6 chars) are required' });
  }
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (exists) return res.status(409).json({ error: 'Email already registered' });

  // Self sign-up always creates a STUDENT. Only admin can make staff.
  const info = db
    .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')")
    .run(name, email.toLowerCase(), bcrypt.hashSync(password, 10));
  const user = toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid));
  res.status(201).json({ token: signToken(user), user });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const row = email && db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase());
  if (!row || !password || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  const user = toUser(row);
  res.json({ token: signToken(user), user });
});

router.get('/me', authenticate, (req, res) => {
  res.json(toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
});

module.exports = router;
