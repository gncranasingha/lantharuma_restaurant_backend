const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const Admin = require('../models/Admin');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { message: 'Too many attempts, try later' } });

router.post('/login', limiter, async (req, res) => {
  const { username, password } = req.body || {};
  const admin = await Admin.findOne({ username: String(username || '') });
  if (!admin || !(await bcrypt.compare(String(password || ''), admin.password)))
    return res.status(401).json({ message: 'Invalid username or password' });
  const token = jwt.sign({ id: admin._id, username: admin.username }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, username: admin.username });
});

module.exports = router;
