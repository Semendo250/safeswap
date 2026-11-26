const express = require('express');
const router = express.Router();
const { chat } = require('../controllers/assistant.controller');

// Simple per-IP limit so nobody can drain the free Gemini quota: 15 messages per minute
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 15;
const hits = new Map();

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of hits) {
    if (now > entry.reset) hits.delete(ip);
  }
}, WINDOW_MS).unref();

function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  let entry = hits.get(key);
  if (!entry || now > entry.reset) {
    entry = { count: 0, reset: now + WINDOW_MS };
    hits.set(key, entry);
  }
  entry.count += 1;
  if (entry.count > MAX_PER_WINDOW) {
    return res.status(429).json({ error: 'Too many messages. Please wait a minute and try again.' });
  }
  next();
}

// Public: works for logged-in and logged-out visitors
router.post('/', rateLimit, chat);

module.exports = router;