const Payment = require('../models/Payment');
const AuditLog = require('../models/AuditLog');

const HOUR_MS = 60 * 60 * 1000;
const LOG_FAILED_MESSAGE = 'Could not record this in the activity log, so nothing was saved. Please try again.';

// Writes the activity log entry and THROWS if it cannot be saved. Called BEFORE the action.
function logActionStrict(req, action, { targetId, summary, reason, meta } = {}) {
  return AuditLog.create({
    admin: req.user._id,
    adminName: req.user.fullName,
    action,
    targetType: 'payment',
    targetId: targetId ? String(targetId) : undefined,
    summary,
    reason: reason || undefined,
    meta,
  });
}

async function markLogFailed(entry, why) {
  try {
    await AuditLog.updateOne(
      { _id: entry._id },
      { $set: { summary: `NOT SAVED (${why}): ${entry.summary}`, 'meta.failed': true } }
    );
  } catch (err) {
    console.error('Could not mark the audit entry as not saved:', err.message);
  }
}

// Hours a payment must have been pending before it counts as stale. Never under 6,
// so a buyer still entering their M-Pesa PIN can't be caught by a cleanup.
function hoursParam(value) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return 24;
  return Math.min(Math.max(n, 6), 720);
}

// GET /api/admin/payments/stale-count?hours=24
async function getStaleCount(req, res) {
  try {
    const hours = hoursParam(req.query.hours);
    const cutoff = new Date(Date.now() - hours * HOUR_MS);
    const [count, oldest] = await Promise.all([
      Payment.countDocuments({ status: 'pending', createdAt: { $lt: cutoff } }),
      Payment.findOne({ status: 'pending', createdAt: { $lt: cutoff } })
        .sort({ createdAt: 1 })
        .select('createdAt')
        .lean(),
    ]);
    res.json({ count, hours, oldest: oldest ? oldest.createdAt : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// POST /api/admin/payments/expire-stale  { hours }
// Marks old pending payments as failed. Silent: nobody is notified.
async function expireStale(req, res) {
  try {
    const hours = hoursParam(req.body?.hours);
    const cutoff = new Date(Date.now() - hours * HOUR_MS);
    const filter = { status: 'pending', createdAt: { $lt: cutoff } };

    const expected = await Payment.countDocuments(filter);
    if (expected === 0) return res.json({ expired: 0, hours });

    // Record it in the activity log FIRST. If that fails, nothing is changed.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'payment.expire', {
        summary: `Cleaning up about ${expected} pending payment${expected === 1 ? '' : 's'} older than ${hours} hours (marked failed, nobody notified)`,
        meta: { expected, hours },
      });
    } catch (err) {
      console.error('Audit log failed, cleanup not run:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    let expired = 0;
    try {
      const result = await Payment.updateMany(filter, { status: 'failed' });
      expired = result.modifiedCount || 0;
    } catch (err) {
      await markLogFailed(logEntry, 'error');
      throw err;
    }

    // Put the real number in the log
    try {
      await AuditLog.updateOne(
        { _id: logEntry._id },
        {
          $set: {
            summary: `Cleaned up ${expired} pending payment${expired === 1 ? '' : 's'} older than ${hours} hours (marked failed, nobody notified)`,
            'meta.expired': expired,
          },
        }
      );
    } catch (err) {
      console.error('Audit log update failed:', err.message);
    }

    res.json({ expired, hours });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/admin/payments/:id/review/clear  { reason }
async function clearReview(req, res) {
  try {
    const id = String(req.params.id);
    if (!/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid payment id' });
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a reason' });

    const existing = await Payment.findOne({ _id: id, needsReview: true }).select('checkoutRequestId');
    if (!existing) return res.status(404).json({ error: 'This payment is not flagged for review' });

    // Record it in the activity log FIRST. If that fails, nothing is changed.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'payment.review', {
        targetId: existing._id,
        summary: `Marked payment ${existing.checkoutRequestId} as reviewed`,
        reason,
      });
    } catch (err) {
      console.error('Audit log failed, review not cleared:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    const p = await Payment.findOneAndUpdate({ _id: id, needsReview: true }, { needsReview: false }, { new: true });
    if (!p) {
      await markLogFailed(logEntry, 'record changed');
      return res.status(404).json({ error: 'This payment is not flagged for review' });
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getStaleCount, expireStale, clearReview };