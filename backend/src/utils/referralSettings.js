const Setting = require('../models/Setting');

const KEY = 'referral';
const DEFAULTS = { enabled: true, discountPercent: 50, maxCreditsPerUser: 10 };
let cache = null;
let cachedAt = 0;

function normalize(v) {
  const d = Number(v && v.discountPercent);
  const m = Number(v && v.maxCreditsPerUser);
  return {
    enabled: v && typeof v.enabled === 'boolean' ? v.enabled : DEFAULTS.enabled,
    discountPercent: Number.isInteger(d) && d >= 10 && d <= 100 ? d : DEFAULTS.discountPercent,
    maxCreditsPerUser: Number.isInteger(m) && m >= 1 && m <= 50 ? m : DEFAULTS.maxCreditsPerUser,
  };
}

async function getReferralSettings() {
  if (cache && Date.now() - cachedAt < 30 * 1000) return cache;
  let value = null;
  try {
    const row = await Setting.findOne({ key: KEY }).lean();
    value = row && row.value;
  } catch (e) {
    // defaults
  }
  cache = normalize(value);
  cachedAt = Date.now();
  return cache;
}

// Returns { settings, before } or { error }
async function setReferralSettings(patch) {
  const before = await getReferralSettings();
  const next = { ...before };
  if (patch.enabled !== undefined) next.enabled = !!patch.enabled;
  if (patch.discountPercent !== undefined) {
    const n = Number(patch.discountPercent);
    if (!Number.isInteger(n) || n < 10 || n > 100) return { error: 'Discount must be a whole number from 10 to 100' };
    next.discountPercent = n;
  }
  if (patch.maxCreditsPerUser !== undefined) {
    const n = Number(patch.maxCreditsPerUser);
    if (!Number.isInteger(n) || n < 1 || n > 50) return { error: 'Max credits must be a whole number from 1 to 50' };
    next.maxCreditsPerUser = n;
  }
  await Setting.findOneAndUpdate({ key: KEY }, { value: next }, { upsert: true, new: true });
  cache = next;
  cachedAt = Date.now();
  return { settings: next, before };
}

module.exports = { getReferralSettings, setReferralSettings };