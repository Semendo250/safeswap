const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { notify } = require('../utils/notify');
const { calculateTrustScore } = require('../utils/trustScore');
const { ROLES, ROLE_INFO } = require('../utils/adminPermissions');

const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OWNER_CONFIRM =
  'Making someone an owner gives them full control, and no other owner can change or remove them. Tick "I understand" to continue.';
const LOG_FAILED_MESSAGE = 'Could not record this in the activity log, so nothing was saved. Please try again.';

const validRole = (v) => typeof v === 'string' && ROLES.includes(v);
const roleLabel = (r) => (ROLE_INFO.find((x) => x.value === r) || {}).label || 'No role';
const bodyReason = (req) => String(req.body?.reason || '').trim().slice(0, 300);

function shape(u) {
  return {
    _id: u._id,
    fullName: u.fullName,
    email: u.email,
    adminRole: u.adminRole || null,
    createdAt: u.createdAt,
  };
}

// Writes the activity log entry and THROWS if it cannot be saved. Called BEFORE the change.
function logActionStrict(req, action, { targetId, summary, reason, meta } = {}) {
  return AuditLog.create({
    admin: req.user._id,
    adminName: req.user.fullName,
    action,
    targetType: 'admin',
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

// Runs the database change. If it throws, the log entry is marked as not saved.
async function guarded(entry, work) {
  try {
    return await work();
  } catch (err) {
    await markLogFailed(entry, 'error');
    throw err;
  }
}

// GET /api/admin/admins
async function list(req, res) {
  try {
    const admins = await User.find({ role: 'admin' })
      .select('fullName email adminRole createdAt')
      .sort({ createdAt: 1 })
      .lean();
    res.json({ admins: admins.map(shape), roles: ROLE_INFO, meId: String(req.user._id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// POST /api/admin/admins  { email, adminRole, reason, confirmSecondOwner }
async function add(req, res) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const adminRole = req.body?.adminRole;
    const reason = bodyReason(req);

    if (!email || email.length > 254 || !EMAIL_RX.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (!validRole(adminRole)) return res.status(400).json({ error: 'Pick a valid role.' });
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a reason (at least 3 characters).' });
    if (adminRole === 'owner' && req.body?.confirmSecondOwner !== true) {
      return res.status(400).json({ error: OWNER_CONFIRM, needsConfirmation: true });
    }

    const target = await User.findOne({ email }).select('fullName email role isBanned emailVerified');
    if (!target) return res.status(404).json({ error: 'No user has that email.' });
    if (target.role === 'admin') return res.status(409).json({ error: 'That person is already an admin.' });
    if (target.isBanned) return res.status(400).json({ error: 'That user is banned. Unban them first.' });
    if (!target.emailVerified) {
      return res.status(400).json({ error: 'That account has not been approved yet. Approve it first.' });
    }

    // Record it in the activity log FIRST. If that fails, nobody is made an admin.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'admin.role_grant', {
        targetId: target._id,
        summary: `Made ${target.fullName} (${target.email}) an admin with the ${roleLabel(adminRole)} role`,
        reason,
        meta: {
          target: { id: String(target._id), name: target.fullName, email: target.email },
          oldRole: null,
          newRole: adminRole,
          secondOwnerConfirmed: adminRole === 'owner' ? true : undefined,
        },
      });
    } catch (err) {
      console.error('Audit log failed, admin not added:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    // The conditions are repeated in the update so two requests can never both win
    const updated = await guarded(logEntry, () =>
      User.findOneAndUpdate(
        { _id: target._id, role: { $ne: 'admin' }, isBanned: { $ne: true }, emailVerified: true },
        { $set: { role: 'admin', adminRole, trustScore: 99 } },
        { new: true }
      )
    );
    if (!updated) {
      await markLogFailed(logEntry, 'user changed');
      return res.status(409).json({ error: 'That account just changed. Refresh and try again.' });
    }

    await notify({
      userId: updated._id,
      actorId: req.user._id,
      type: 'admin_role',
      title: 'You are now a SafeSwap admin',
      body: `You were given the ${roleLabel(adminRole)} role.`,
      link: '/admin',
    });

    res.status(201).json({ admin: shape(updated), message: `${updated.fullName} is now an admin (${roleLabel(adminRole)}).` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/admin/admins/:id  { adminRole, reason, confirmSecondOwner }
// An owner can never be changed here (not by themselves, not by another owner). That also
// guarantees there is always at least one owner: nothing in this file can remove one.
async function changeRole(req, res) {
  try {
    const id = String(req.params.id);
    const adminRole = req.body?.adminRole;
    const reason = bodyReason(req);

    if (!isId(id)) return res.status(400).json({ error: 'Invalid admin id.' });
    if (!validRole(adminRole)) return res.status(400).json({ error: 'Pick a valid role.' });
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a reason (at least 3 characters).' });
    if (id === String(req.user._id)) return res.status(403).json({ error: 'You cannot change your own role.' });

    const target = await User.findById(id).select('fullName email role adminRole');
    if (!target || target.role !== 'admin') return res.status(404).json({ error: 'That person is not an admin.' });
    if (target.adminRole === 'owner') {
      return res.status(403).json({ error: 'An owner cannot be changed by another owner.' });
    }

    const oldRole = target.adminRole || null;
    if (oldRole === adminRole) return res.status(400).json({ error: 'They already have that role.' });
    if (adminRole === 'owner' && req.body?.confirmSecondOwner !== true) {
      return res.status(400).json({ error: OWNER_CONFIRM, needsConfirmation: true });
    }

    // Record it in the activity log FIRST. If that fails, the role is not changed.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'admin.role_change', {
        targetId: target._id,
        summary: `Changed ${target.fullName} (${target.email}) from ${roleLabel(oldRole)} to ${roleLabel(adminRole)}`,
        reason,
        meta: {
          target: { id: String(target._id), name: target.fullName, email: target.email },
          oldRole,
          newRole: adminRole,
          secondOwnerConfirmed: adminRole === 'owner' ? true : undefined,
        },
      });
    } catch (err) {
      console.error('Audit log failed, role not changed:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    const updated = await guarded(logEntry, () =>
      User.findOneAndUpdate(
        { _id: target._id, role: 'admin', adminRole: oldRole },
        { $set: { adminRole } },
        { new: true }
      )
    );
    if (!updated) {
      await markLogFailed(logEntry, 'admin changed');
      return res.status(409).json({ error: 'That admin just changed. Refresh and try again.' });
    }

    await notify({
      userId: updated._id,
      actorId: req.user._id,
      type: 'admin_role',
      title: 'Your admin role changed',
      body: `Your role is now ${roleLabel(adminRole)}.`,
      link: '/admin',
    });

    res.json({ admin: shape(updated), message: `${updated.fullName} is now ${roleLabel(adminRole)}.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// DELETE /api/admin/admins/:id  { reason }
// Takes effect on their very next request: authMiddleware reads role from the database every time.
async function revoke(req, res) {
  try {
    const id = String(req.params.id);
    const reason = bodyReason(req);

    if (!isId(id)) return res.status(400).json({ error: 'Invalid admin id.' });
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a reason (at least 3 characters).' });
    if (id === String(req.user._id)) return res.status(403).json({ error: 'You cannot revoke your own access.' });

    const target = await User.findById(id).select('fullName email role adminRole');
    if (!target || target.role !== 'admin') return res.status(404).json({ error: 'That person is not an admin.' });
    if (target.adminRole === 'owner') {
      return res.status(403).json({ error: 'An owner cannot be revoked by another owner.' });
    }

    const oldRole = target.adminRole || null;

    // Record it in the activity log FIRST. If that fails, the access is not removed.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'admin.role_revoke', {
        targetId: target._id,
        summary: `Revoked admin access for ${target.fullName} (${target.email}), was ${roleLabel(oldRole)}`,
        reason,
        meta: {
          target: { id: String(target._id), name: target.fullName, email: target.email },
          oldRole,
          newRole: null,
        },
      });
    } catch (err) {
      console.error('Audit log failed, access not revoked:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    const updated = await guarded(logEntry, () =>
      User.findOneAndUpdate(
        { _id: target._id, role: 'admin', adminRole: { $ne: 'owner' } },
        { $set: { role: 'student' }, $unset: { adminRole: 1 } },
        { new: true }
      )
    );
    if (!updated) {
      await markLogFailed(logEntry, 'admin changed');
      return res.status(409).json({ error: 'That admin just changed. Refresh and try again.' });
    }

    // Admins showed 99 while they were admins. Put the normal score back (best effort).
    try {
      updated.trustScore = calculateTrustScore(updated);
      await updated.save();
    } catch (err) {
      console.error('Trust score reset failed:', err.message);
    }

    await notify({
      userId: updated._id,
      actorId: req.user._id,
      type: 'admin_role',
      title: 'Your admin access was removed',
      body: 'You no longer have access to the SafeSwap admin area.',
      link: '/profile',
    });

    res.json({ ok: true, message: `${updated.fullName} is no longer an admin.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { list, add, changeRole, revoke };