const express = require('express');
const router = express.Router();
const optionalAuth = require('../middleware/optionalAuth.middleware');
const { chat } = require('../controllers/assistant.controller');

// Simple per-IP limit so nobody can drain the free Gemini quota
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 15; // visitors and normal users
const MAX_PER_WINDOW_ADMIN = 40; // admins
const hits = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of hits) {
    if (now > entry.reset) hits.delete(ip);
  }
}, WINDOW_MS).unref();

function rateLimit(req, res, next) {
  const now = Date.now();
  const isAdmin = req.user && req.user.role === 'admin' && !!req.user.adminRole;
  const key = isAdmin ? `admin:${req.user._id}` : req.ip || 'unknown';
  const max = isAdmin ? MAX_PER_WINDOW_ADMIN : MAX_PER_WINDOW;
  let entry = hits.get(key);
  if (!entry || now > entry.reset) {
    entry = { count: 0, reset: now + WINDOW_MS };
    hits.set(key, entry);
  }
  entry.count += 1;
  if (entry.count > max) {
    return res.status(429).json({ error: 'Too many messages. Please wait a minute and try again.' });
  }
  next();
}

// Public: works for logged-in and logged-out visitors. optionalAuth tells us if it is an admin.
router.post('/', optionalAuth, rateLimit, chat);

module.exports = router;