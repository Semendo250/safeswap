const mongoose = require('mongoose');

// One row per chatbot message from visitors and students (never admin mode).
// No user id and no name are stored. The message text is saved only when the bot could not help,
// and it is cleaned of phone numbers, emails and IMEIs first. Rows delete themselves after 90 days.
const assistantLogSchema = new mongoose.Schema({
  topic: { type: String, default: 'other' },
  source: { type: String, default: 'kb' }, // ai | kb | smalltalk | fee
  loggedIn: { type: Boolean, default: false },
  unanswered: { type: Boolean, default: false },
  text: { type: String },
  createdAt: { type: Date, default: Date.now, index: { expires: 60 * 60 * 24 * 90 } },
});

module.exports = mongoose.model('AssistantLog', assistantLogSchema);