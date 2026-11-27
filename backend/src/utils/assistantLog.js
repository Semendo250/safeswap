const AssistantLog = require('../models/AssistantLog');

function redact(s) {
  return String(s)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/\b[a-f0-9]{24}\b/gi, '[id]')
    .replace(/(?:\+?254|0)[17]\d{8}\b/g, '[phone]')
    .replace(/\b\d{9,}\b/g, '[number]')
    .slice(0, 200);
}

// Fire and forget: logging must never slow down or break a chat reply
function logEvent({ topic, source, loggedIn, unanswered, message }) {
  AssistantLog.create({
    topic: topic || 'other',
    source,
    loggedIn: !!loggedIn,
    unanswered: !!unanswered,
    text: unanswered ? redact(message) : undefined,
  }).catch((err) => console.error('Assistant log failed:', err.message));
}

module.exports = { logEvent };