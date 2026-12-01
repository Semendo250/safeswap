const User = require('../models/User');
const { ensureCode } = require('../utils/referrals');
const { getReferralSettings } = require('../utils/referralSettings');

// GET /api/referrals/me
async function me(req, res) {
  try {
    const s = await getReferralSettings();
    const code = s.enabled ? await ensureCode(req.user._id) : null;
    const [u, invited] = await Promise.all([
      User.findById(req.user._id).select('feeCredits feeCreditsUsed referralsRewarded').lean(),
      User.countDocuments({ referredBy: req.user._id }),
    ]);
    res.json({
      enabled: s.enabled,
      code,
      invited,
      rewarded: (u && u.referralsRewarded) || 0,
      credits: (u && u.feeCredits) || 0,
      used: (u && u.feeCreditsUsed) || 0,
      discountPercent: s.discountPercent,
      maxCredits: s.maxCreditsPerUser,
    });
  } catch (err) {
    console.error('referrals me failed:', err.message);
    res.status(500).json({ error: 'Could not load your referral details' });
  }
}

module.exports = { me };