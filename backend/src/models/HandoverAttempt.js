const mongoose = require('mongoose');

// One row per scan or code try, successful or not. Deleted automatically after 180 days.
const attemptSchema = new mongoose.Schema({
  handover: { type: mongoose.Schema.Types.ObjectId, ref: 'Handover' },
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing' },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  result: { type: String, enum: ['success', 'failed'], required: true },
  reason: { type: String }, // expired, wrong_person, already_used, replaced, invalid, wrong_code, locked, payment_not_held, code_disabled, not_scanned
  method: { type: String, enum: ['qr', 'code'] },
  createdAt: { type: Date, default: Date.now, index: { expires: 60 * 60 * 24 * 180 } },
});

module.exports = mongoose.model('HandoverAttempt', attemptSchema);