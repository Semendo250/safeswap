const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { getReferralSettings, setReferralSettings } = require('../utils/referralSettings');

const PAGE = 20;
const HAS_REF = { referredBy: { $exists: true, $ne: null } };
const LOG_FAILED_MESSAGE = 'Could not record this in the activity log, so nothing was saved. Please try again.';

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

async function getSettings(req, res) {
  try {
    res.json(await getReferralSettings());
  } catch (err) {
    res.status(500).json({ error: 'Could not load settings' });
  }
}

// PATCH body: { enabled, discountPercent, maxCreditsPerUser, reason }
async function updateSettings(req, res) {
  try {
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a short reason' });

    // Record it in the activity log FIRST. If that fails, nothing is changed.
    let logEntry;
    try {
      logEntry = await AuditLog.create({
        admin: req.user._id,
        adminName: req.user.fullName,
        action: 'settings.referral',
        targetType: 'settings',
        targetId: 'referral',
        summary: 'Referral settings change',
        reason,
      });
    } catch (err) {
      console.error('Audit log failed, referral settings not changed:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    let out;
    try {
      out = await setReferralSettings(req.body);
    } catch (err) {
      await markLogFailed(logEntry, 'error');
      throw err;
    }
    if (out.error) {
      await markLogFailed(logEntry, 'rejected');
      return res.status(400).json({ error: out.error });
    }

    try {
      await AuditLog.updateOne(
        { _id: logEntry._id },
        {
          $set: {
            summary: `Referral rewards ${out.settings.enabled ? 'on' : 'off'}, discount ${out.before.discountPercent}% to ${out.settings.discountPercent}%, max credits ${out.settings.maxCreditsPerUser}`,
          },
        }
      );
    } catch (err) {
      console.error('Audit log update failed:', err.message);
    }

    res.json({ message: 'Referral settings saved.', settings: out.settings });
  } catch (err) {
    res.status(500).json({ error: 'Could not save settings' });
  }
}

async function getStats(req, res) {
  try {
    const [referred, rewarded, sums, top] = await Promise.all([
      User.countDocuments(HAS_REF),
      User.countDocuments({ ...HAS_REF, referrerRewarded: true }),
      User.aggregate([
        { $group: { _id: null, outstanding: { $sum: '$feeCredits' }, used: { $sum: '$feeCreditsUsed' } } },
      ]),
      User.aggregate([
        { $match: HAS_REF },
        {
          $group: {
            _id: '$referredBy',
            invited: { $sum: 1 },
            rewarded: { $sum: { $cond: ['$referrerRewarded', 1, 0] } },
          },
        },
        { $sort: { invited: -1 } },
        { $limit: 10 },
        { $lookup: { from: User.collection.name, localField: '_id', foreignField: '_id', as: 'u' } },
      ]),
    ]);
    res.json({
      referred,
      rewarded,
      creditsOutstanding: sums[0] ? sums[0].outstanding : 0,
      creditsUsed: sums[0] ? sums[0].used : 0,
      topReferrers: top.map((r) => ({
        userId: r._id,
        name: r.u[0] ? r.u[0].fullName : 'Deleted user',
        invited: r.invited,
        rewarded: r.rewarded,
      })),
    });
  } catch (err) {
    console.error('referral stats failed:', err.message);
    res.status(500).json({ error: 'Could not load statistics' });
  }
}

async function list(req, res) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const [rows, total] = await Promise.all([
      User.find(HAS_REF)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE)
        .limit(PAGE)
        .select('fullName email createdAt emailVerified referrerRewarded referredBy')
        .populate('referredBy', 'fullName')
        .lean(),
      User.countDocuments(HAS_REF),
    ]);
    res.json({
      total,
      page,
      pages: Math.max(Math.ceil(total / PAGE), 1),
      referrals: rows.map((u) => ({
        _id: u._id,
        name: u.fullName,
        email: u.email,
        joined: u.createdAt,
        approved: !!u.emailVerified,
        firstDealDone: !!u.referrerRewarded,
        referrerName: u.referredBy ? u.referredBy.fullName : 'Deleted user',
      })),
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not load referrals' });
  }
}

module.exports = { getSettings, updateSettings, getStats, list };