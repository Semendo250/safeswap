const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { getReferralSettings, setReferralSettings } = require('../utils/referralSettings');

const PAGE = 20;
const HAS_REF = { referredBy: { $exists: true, $ne: null } };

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
    const out = await setReferralSettings(req.body);
    if (out.error) return res.status(400).json({ error: out.error });

    await AuditLog.create({
      admin: req.user._id,
      adminName: req.user.fullName,
      action: 'settings.referral',
      targetType: 'settings',
      targetId: 'referral',
      summary: `Referral rewards ${out.settings.enabled ? 'on' : 'off'}, discount ${out.before.discountPercent}% to ${out.settings.discountPercent}%, max credits ${out.settings.maxCreditsPerUser}`,
      reason,
    }).catch(() => {});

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