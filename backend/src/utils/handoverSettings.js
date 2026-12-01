const Setting = require('../models/Setting');

const KEY = 'handover';
const DEFAULTS = { expiryMinutes: 15, codeFallback: true, requireQr: true };

let cache = null;
let cachedAt = 0;

function normalize(v) {
  const n = Number(v && v.expiryMinutes);
  return {
    expiryMinutes: Number.isInteger(n) && n >= 2 && n <= 60 ? n : DEFAULTS.expiryMinutes,
    codeFallback: v && typeof v.codeFallback === 'boolean' ? v.codeFallback : DEFAULTS.codeFallback,
    requireQr: v && typeof v.requireQr === 'boolean' ? v.requireQr : DEFAULTS.requireQr,
    // Payments made before this moment keep the old manual confirm button
    launchedAt: new Date((v && v.launchedAt) || Date.now()),
  };
}

async function getHandoverSettings() {
  if (cache && Date.now() - cachedAt < 30 * 1000) return cache;
  let value = null;
  try {
    const row = await Setting.findOne({ key: KEY }).lean();
    value = row && row.value;
  } catch (e) {
    // use defaults
  }
  if (!value || !value.launchedAt) {
    value = { ...DEFAULTS, ...(value || {}), launchedAt: new Date().toISOString() };
    try {
      await Setting.findOneAndUpdate({ key: KEY }, { value }, { upsert: true, new: true });
    } catch (e) {
      // ignore
    }
  }
  cache = normalize(value);
  cachedAt = Date.now();
  return cache;
}

// Returns { settings } or { error }
async function setHandoverSettings(patch) {
  const current = await getHandoverSettings();
  const next = { ...current };

  if (patch.expiryMinutes !== undefined) {
    const n = Number(patch.expiryMinutes);
    if (!Number.isInteger(n) || n < 2 || n > 60) return { error: 'Expiry must be a whole number of minutes from 2 to 60' };
    next.expiryMinutes = n;
  }
  if (patch.codeFallback !== undefined) next.codeFallback = !!patch.codeFallback;
  if (patch.requireQr !== undefined) next.requireQr = !!patch.requireQr;

  const value = { ...next, launchedAt: current.launchedAt.toISOString() };
  await Setting.findOneAndUpdate({ key: KEY }, { value }, { upsert: true, new: true });
  cache = normalize(value);
  cachedAt = Date.now();
  return { settings: cache, before: current };
}

module.exports = { getHandoverSettings, setHandoverSettings };