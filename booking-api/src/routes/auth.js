// /api/auth  -> register (students only), login, me
const express = require('express');
const bcrypt = require('bcryptjs');
const { db, toUser } = require('../db');
const { signToken, authenticate } = require('../auth');

const router = express.Router();

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'name, email and password (min 6 chars) are required' });
  }
  const exists = await db.get('SELECT id FROM users WHERE email = ?', email.toLowerCase());
  if (exists) return res.status(409).json({ error: 'Email already registered' });

  // Self sign-up always creates a STUDENT. Only admin can make staff.
  const info = await db.run("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')", name, email.toLowerCase(), bcrypt.hashSync(password, 10));
  const user = toUser(await db.get('SELECT * FROM users WHERE id = ?', info.lastInsertRowid));
  res.status(201).json({ token: signToken(user), user });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const row = email && await db.get('SELECT * FROM users WHERE email = ?', String(email).toLowerCase());
  if (!row || !password || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  const user = toUser(row);
  res.json({ token: signToken(user), user });
});

router.get('/me', authenticate, async (req, res) => {
  res.json(toUser(await db.get('SELECT * FROM users WHERE id = ?', req.user.id)));
});

module.exports = router;
