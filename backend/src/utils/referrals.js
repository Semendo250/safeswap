const crypto = require('crypto');
const User = require('../models/User');
const { notify } = require('./notify');
const { getReferralSettings } = require('./referralSettings');

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newCode() {
  let s = '';
  for (let i = 0; i < 6; i += 1) s += CHARS[crypto.randomInt(0, CHARS.length)];
  return s;
}

// Returns the user's referral code, creating it the first time
async function ensureCode(userId) {
  for (let i = 0; i < 6; i += 1) {
    const u = await User.findById(userId).select('referralCode').lean();
    if (u && u.referralCode) return u.referralCode;
    try {
      const done = await User.findOneAndUpdate(
        { _id: userId, referralCode: { $exists: false } },
        { referralCode: newCode() },
        { new: true }
      ).select('referralCode');
      if (done && done.referralCode) return done.referralCode;
    } catch (err) {
      if (err.code !== 11000) throw err; // code clash: try another
    }
  }
  return null;
}

// Call when a deal is completed, with both people's ids. The first completed deal of a
// referred friend earns their referrer one fee credit.
async function onDealCompleted(userIds) {
  try {
    const s = await getReferralSettings();
    if (!s.enabled) return;
    for (const id of userIds) {
      const friend = await User.findOneAndUpdate(
        { _id: id, referredBy: { $exists: true, $ne: null }, referrerRewarded: { $ne: true } },
        { referrerRewarded: true },
        { new: true }
      ).select('referredBy fullName');
      if (!friend) continue;

      const granted = await User.updateOne(
        { _id: friend.referredBy, feeCredits: { $lt: s.maxCreditsPerUser } },
        { $inc: { feeCredits: 1, referralsRewarded: 1 } }
      );
      if (granted.modifiedCount) {
        notify({
          userId: friend.referredBy,
          type: 'announcement',
          title: 'You earned a fee discount',
          body: `${String(friend.fullName).split(' ')[0]} completed their first deal. Your next sale gets a lower service fee.`,
          link: '/profile',
        }).catch(() => {});
      }
    }
  } catch (err) {
    console.error('onDealCompleted failed:', err.message);
  }
}

module.exports = { ensureCode, onDealCompleted };