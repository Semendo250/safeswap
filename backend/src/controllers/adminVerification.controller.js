const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { notify } = require('../utils/notify');

const MAX_BULK = 200;
const LOG_FAILED_MESSAGE = 'Could not record this in the activity log, so nothing was saved. Please try again.';
const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);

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

// POST /api/admin/verification/approve-all  { ids: [userId, ...] }
// Approves only the accounts the admin was looking at, and only if they are still in the queue.
async function approveAllFallback(req, res) {
  try {
    const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids.filter(isId))].slice(0, MAX_BULK) : [];
    if (!ids.length) return res.status(400).json({ error: 'No accounts to approve' });

    const users = await User.find({
      _id: { $in: ids },
      verificationPath: 'fallback',
      fallbackApproved: false,
      fallbackRejected: { $ne: true },
      isBanned: { $ne: true },
    })
      .select('_id')
      .lean();

    if (!users.length) return res.json({ ok: true, approved: 0 });
    const approveIds = users.map((u) => u._id);

    // Record it in the activity log FIRST. If that fails, nobody is approved.
    let logEntry;
    try {
      logEntry = await AuditLog.create({
        admin: req.user._id,
        adminName: req.user.fullName,
        action: 'verification.approve_all',
        targetType: 'user',
        summary: `Approving up to ${approveIds.length} account${approveIds.length === 1 ? '' : 's'} from the verification queue at once`,
        meta: { expected: approveIds.length },
      });
    } catch (err) {
      console.error('Audit log failed, accounts not approved:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    let approved = 0;
    try {
      const result = await User.updateMany(
        { _id: { $in: approveIds }, fallbackApproved: false },
        { fallbackApproved: true, fallbackRejected: false, emailVerified: true }
      );
      approved = result.modifiedCount || 0;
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
            summary: `Approved ${approved} account${approved === 1 ? '' : 's'} from the verification queue at once`,
            'meta.approved': approved,
          },
        }
      );
    } catch (err) {
      console.error('Audit log update failed:', err.message);
    }

    // Tell each user they can log in, a few at a time
    for (let i = 0; i < approveIds.length; i += 20) {
      await Promise.all(
        approveIds.slice(i, i + 20).map((userId) =>
          notify({
            userId,
            actorId: req.user._id,
            type: 'verification_approved',
            title: "You're verified",
            body: 'Your account is approved — you can now log in.',
            link: '/profile',
          }).catch(() => {})
        )
      );
    }

    res.json({ ok: true, approved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { approveAllFallback };