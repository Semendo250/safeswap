const crypto = require('crypto');
const Handover = require('../models/Handover');
const HandoverAttempt = require('../models/HandoverAttempt');
const Listing = require('../models/Listing');
const paymentStore = require('../utils/paymentStore');
const { getHandoverSettings } = require('../utils/handoverSettings');
const { releaseAndComplete } = require('../utils/handoverRelease');

const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const CONFIRM_WINDOW_MS = 3 * 60 * 1000;
const MAX_CODE_TRIES = 5;
const PREFIX = 'safeswap-handover:';

// 20 actions per minute per user
const hits = new Map();
function limited(userId) {
  const now = Date.now();
  let e = hits.get(userId);
  if (!e || now > e.reset) {
    e = { count: 0, reset: now + 60 * 1000 };
    hits.set(userId, e);
  }
  e.count += 1;
  return e.count > 20;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
}, 60 * 1000).unref();

const MESSAGES = {
  expired: 'This code has expired. Ask the seller to show a new one.',
  wrong_person: 'This code is not for you. Only the buyer who paid can scan it.',
  already_used: 'This code was already used.',
  replaced: 'The seller showed a newer code. Ask them to show it again.',
  invalid: 'This code is not valid.',
  wrong_code: 'That code is not right.',
  locked: 'Too many wrong tries. Ask the seller to show a new code.',
  payment_not_held: 'There is no held payment for you on this item.',
  code_disabled: 'Typing a code is turned off. Please scan the QR code.',
  not_scanned: 'Scan the code again to continue.',
};

async function logAttempt({ handover, listing, user, result, reason, method }) {
  try {
    await HandoverAttempt.create({
      handover: handover ? handover._id || handover : undefined,
      listing: listing ? listing._id || listing : undefined,
      user,
      result,
      reason,
      method,
    });
  } catch (e) {
    console.error('Handover attempt log failed:', e.message);
  }
}

async function fail(res, { h, listingId, user, reason, method, status = 400 }) {
  if (h) await Handover.updateOne({ _id: h._id }, { $inc: { failedAttempts: 1 } }).catch(() => {});
  await logAttempt({ handover: h, listing: h ? h.listing : listingId, user: user._id, result: 'failed', reason, method });
  return res.status(status).json({ error: MESSAGES[reason] || 'Could not verify this code.', reason });
}

// POST /api/handover/listing/:listingId/qr   (seller)
async function createQr(req, res) {
  try {
    if (req.user.role === 'admin') return res.status(403).json({ error: 'Admins cannot do this' });
    if (limited(String(req.user._id))) return res.status(429).json({ error: 'Too many tries. Wait a minute.' });

    const listingId = String(req.params.listingId);
    if (!isId(listingId)) return res.status(400).json({ error: 'Invalid listing' });

    const listing = await Listing.findById(listingId).select('seller title');
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    if (String(listing.seller) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the seller can show the handover code.' });
    }

    const held = await paymentStore.getHeldByListingId(listingId);
    if (!held) return res.status(409).json({ error: 'There is no paid order waiting for a handover on this item.' });

    const s = await getHandoverSettings();
    await Handover.updateMany({ listing: listingId, status: 'shown' }, { status: 'replaced' });

    const token = crypto.randomBytes(24).toString('hex');
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const h = new Handover({
      listing: listingId,
      buyer: held.buyerId,
      seller: listing.seller,
      amount: held.amount,
      paymentAt: held.createdAt,
      checkoutRequestId: held.checkoutRequestId,
      tokenHash: sha(token),
      expiresAt: new Date(Date.now() + s.expiryMinutes * 60 * 1000),
    });
    h.codeHash = sha(`${code}:${h._id}`);
    await h.save();

    res.status(201).json({
      handoverId: h._id,
      payload: `${PREFIX}${token}`,
      code: s.codeFallback ? code : null,
      expiresAt: h.expiresAt,
      expiryMinutes: s.expiryMinutes,
    });
  } catch (err) {
    console.error('createQr failed:', err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

// POST /api/handover/scan   (buyer)   body: { payload } or { listingId, code }
async function scan(req, res) {
  try {
    if (req.user.role === 'admin') return res.status(403).json({ error: 'Admins cannot do this' });
    if (limited(String(req.user._id))) return res.status(429).json({ error: 'Too many tries. Wait a minute.' });

    const s = await getHandoverSettings();
    const user = req.user;
    const rawPayload = String(req.body.payload || '').trim();
    const code = String(req.body.code || '').trim();
    let h = null;
    let method;

    if (rawPayload) {
      method = 'qr';
      const token = rawPayload.startsWith(PREFIX) ? rawPayload.slice(PREFIX.length) : '';
      if (!/^[a-f0-9]{48}$/.test(token)) return fail(res, { user, reason: 'invalid', method });
      const any = await Handover.findOne({ tokenHash: sha(token) });
      if (!any) return fail(res, { user, reason: 'invalid', method });
      h = any;
      if (h.status === 'completed') return fail(res, { h, user, reason: 'already_used', method });
      if (h.status === 'replaced') return fail(res, { h, user, reason: 'replaced', method });
    } else if (code) {
      method = 'code';
      const listingId = String(req.body.listingId || '');
      if (!s.codeFallback) return fail(res, { user, listingId, reason: 'code_disabled', method });
      if (!isId(listingId) || !/^\d{6}$/.test(code)) return fail(res, { user, listingId, reason: 'wrong_code', method });
      h = await Handover.findOne({ listing: listingId, status: 'shown' }).sort({ createdAt: -1 });
      if (!h) return fail(res, { user, listingId, reason: 'invalid', method });
      if (h.failedAttempts >= MAX_CODE_TRIES) return fail(res, { h, user, reason: 'locked', method });
      if (sha(`${code}:${h._id}`) !== h.codeHash) return fail(res, { h, user, reason: 'wrong_code', method });
    } else {
      return res.status(400).json({ error: 'Scan the QR code or type the 6-digit code.' });
    }

    if (h.expiresAt <= new Date()) return fail(res, { h, user, reason: 'expired', method });
    if (String(h.buyer) !== String(user._id)) return fail(res, { h, user, reason: 'wrong_person', method, status: 403 });

    const held = await paymentStore.getHeldByListingId(String(h.listing));
    if (!held || String(held.buyerId) !== String(user._id)) {
      return fail(res, { h, user, reason: 'payment_not_held', method });
    }

    h.scannedBy = user._id;
    h.scannedAt = new Date();
    h.method = method;
    await h.save();

    const listing = await Listing.findById(h.listing).select('title').populate('seller', 'fullName');
    res.json({
      handoverId: h._id,
      listingTitle: listing ? listing.title : 'this item',
      sellerName: listing && listing.seller ? listing.seller.fullName : 'the seller',
      amount: held.amount,
      confirmWithinSeconds: CONFIRM_WINDOW_MS / 1000,
    });
  } catch (err) {
    console.error('scan failed:', err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

// POST /api/handover/:id/confirm   (buyer, after scan)
async function confirm(req, res) {
  try {
    if (limited(String(req.user._id))) return res.status(429).json({ error: 'Too many tries. Wait a minute.' });
    const id = String(req.params.id);
    if (!isId(id)) return res.status(404).json({ error: 'Not found' });

    const h = await Handover.findById(id);
    const user = req.user;
    if (!h || String(h.buyer) !== String(user._id)) return res.status(404).json({ error: 'Not found' });
    if (h.status !== 'shown') return fail(res, { h, user, reason: h.status === 'completed' ? 'already_used' : 'replaced', method: h.method });
    if (h.expiresAt <= new Date()) return fail(res, { h, user, reason: 'expired', method: h.method });
    if (
      String(h.scannedBy || '') !== String(user._id) ||
      !h.scannedAt ||
      Date.now() - new Date(h.scannedAt).getTime() > CONFIRM_WINDOW_MS
    ) {
      return fail(res, { h, user, reason: 'not_scanned', method: h.method });
    }

    // Claim it first so a double tap can only release once
    const claimed = await Handover.findOneAndUpdate(
      { _id: h._id, status: 'shown' },
      { status: 'completed', completedAt: new Date() },
      { new: true }
    );
    if (!claimed) return res.status(409).json({ error: 'This handover was already completed.' });

    const result = await releaseAndComplete(h.listing, user._id);
    if (!result.ok) {
      await Handover.updateOne({ _id: h._id }, { status: 'shown', $unset: { completedAt: 1 } });
      await logAttempt({ handover: h, listing: h.listing, user: user._id, result: 'failed', reason: 'payment_not_held', method: h.method });
      return res.status(409).json({ error: result.error });
    }

    await logAttempt({ handover: h, listing: h.listing, user: user._id, result: 'success', method: h.method });
    res.json({ ok: true, handoverId: h._id, amount: result.amount });
  } catch (err) {
    console.error('confirm failed:', err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

// POST /api/handover/:id/comment   (buyer or seller, once each)   body: { mood: 'good'|'bad', text }
async function comment(req, res) {
  try {
    const id = String(req.params.id);
    if (!isId(id)) return res.status(404).json({ error: 'Not found' });
    const mood = String(req.body.mood || '');
    if (!['good', 'bad'].includes(mood)) return res.status(400).json({ error: 'Choose how it went' });
    const text = String(req.body.text || '').trim().slice(0, 300);

    const h = await Handover.findById(id);
    if (!h || h.status !== 'completed') return res.status(404).json({ error: 'Not found' });

    const me = String(req.user._id);
    let side = null;
    if (String(h.buyer) === me) side = 'buyer';
    else if (String(h.seller) === me) side = 'seller';
    if (!side) return res.status(404).json({ error: 'Not found' });
    if (h[`${side}Mood`]) return res.status(409).json({ error: 'You already left a comment.' });

    h[`${side}Mood`] = mood;
    h[`${side}Comment`] = text || undefined;
    h[`${side}CommentAt`] = new Date();
    await h.save();
    res.json({ ok: true });
  } catch (err) {
    console.error('comment failed:', err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

// GET /api/handover/listing/:listingId   (what the listing page should show this person)
async function status(req, res) {
  try {
    const listingId = String(req.params.listingId);
    if (!isId(listingId)) return res.json({ role: null });
    if (req.user.role === 'admin') return res.json({ role: null });

    const listing = await Listing.findById(listingId).select('seller').lean();
    if (!listing) return res.json({ role: null });

    const me = String(req.user._id);
    const s = await getHandoverSettings();
    const held = await paymentStore.getHeldByListingId(listingId);

    let role = null;
    if (String(listing.seller) === me) role = 'seller';
    else if (held && String(held.buyerId) === me) role = 'buyer';

    const done = await Handover.findOne({ listing: listingId, status: 'completed' }).sort({ completedAt: -1 }).lean();
    if (!role && done && String(done.buyer) === me) role = 'buyer';
    if (!role) return res.json({ role: null });

    const completed =
      done && (String(done.buyer) === me || String(done.seller) === me)
        ? {
            id: done._id,
            completedAt: done.completedAt,
            myMood: role === 'buyer' ? done.buyerMood || null : done.sellerMood || null,
            myComment: role === 'buyer' ? done.buyerComment || '' : done.sellerComment || '',
          }
        : null;

    res.json({
      role,
      held: !!held,
      codeFallback: s.codeFallback,
      expiryMinutes: s.expiryMinutes,
      completed,
      // Payments made before launch can still use the old confirm button
      manualConfirmAllowed: !s.requireQr || (!!held && new Date(held.createdAt) < s.launchedAt),
    });
  } catch (err) {
    console.error('handover status failed:', err.message);
    res.json({ role: null });
  }
}

module.exports = { createQr, scan, confirm, comment, status };