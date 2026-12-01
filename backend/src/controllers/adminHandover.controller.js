const Handover = require('../models/Handover');
const HandoverAttempt = require('../models/HandoverAttempt');
const AuditLog = require('../models/AuditLog');
const { getHandoverSettings, setHandoverSettings } = require('../utils/handoverSettings');

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE = 20;

function effectiveStatus(h, now) {
  if (h.status === 'shown') return h.expiresAt <= now ? 'expired' : 'active';
  return h.status;
}

// GET /api/admin/handovers/settings
async function getSettings(req, res) {
  try {
    const s = await getHandoverSettings();
    res.json({ expiryMinutes: s.expiryMinutes, codeFallback: s.codeFallback, requireQr: s.requireQr, launchedAt: s.launchedAt });
  } catch (err) {
    res.status(500).json({ error: 'Could not load settings' });
  }
}

// PATCH /api/admin/handovers/settings   body: { expiryMinutes, codeFallback, requireQr, reason }
async function updateSettings(req, res) {
  try {
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a short reason' });

    const out = await setHandoverSettings(req.body);
    if (out.error) return res.status(400).json({ error: out.error });

    await AuditLog.create({
      admin: req.user._id,
      adminName: req.user.fullName,
      action: 'settings.handover',
      targetType: 'settings',
      targetId: 'handover',
      summary: `Handover settings: expiry ${out.before.expiryMinutes} to ${out.settings.expiryMinutes} min, code fallback ${out.settings.codeFallback ? 'on' : 'off'}, QR required ${out.settings.requireQr ? 'on' : 'off'}`,
      reason,
    }).catch(() => {});

    res.json({ message: 'Handover settings saved.', settings: out.settings });
  } catch (err) {
    res.status(500).json({ error: 'Could not save settings' });
  }
}

// GET /api/admin/handovers/stats?days=7|30
async function getStats(req, res) {
  try {
    const days = parseInt(req.query.days, 10) === 30 ? 30 : 7;
    const since = new Date(Date.now() - days * DAY_MS);
    const now = new Date();
    const inRange = { createdAt: { $gte: since } };

    const [shown, completed, active, expired, replaced, failedRows, methodRows, timeRows, bg, bb, sg, sb] =
      await Promise.all([
        Handover.countDocuments(inRange),
        Handover.countDocuments({ ...inRange, status: 'completed' }),
        Handover.countDocuments({ ...inRange, status: 'shown', expiresAt: { $gt: now } }),
        Handover.countDocuments({ ...inRange, status: 'shown', expiresAt: { $lte: now } }),
        Handover.countDocuments({ ...inRange, status: 'replaced' }),
        HandoverAttempt.aggregate([
          { $match: { ...inRange, result: 'failed' } },
          { $group: { _id: '$reason', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        Handover.aggregate([
          { $match: { ...inRange, status: 'completed' } },
          { $group: { _id: '$method', count: { $sum: 1 } } },
        ]),
        Handover.aggregate([
          { $match: { ...inRange, status: 'completed', paymentAt: { $exists: true } } },
          { $group: { _id: null, avg: { $avg: { $subtract: ['$completedAt', '$paymentAt'] } } } },
        ]),
        Handover.countDocuments({ ...inRange, buyerMood: 'good' }),
        Handover.countDocuments({ ...inRange, buyerMood: 'bad' }),
        Handover.countDocuments({ ...inRange, sellerMood: 'good' }),
        Handover.countDocuments({ ...inRange, sellerMood: 'bad' }),
      ]);

    const methods = { qr: 0, code: 0 };
    methodRows.forEach((r) => {
      if (r._id) methods[r._id] = r.count;
    });
    const failedTotal = failedRows.reduce((n, r) => n + r.count, 0);

    res.json({
      days,
      shown,
      completed,
      active,
      expired,
      replaced,
      failedTotal,
      failedByReason: failedRows.map((r) => ({ reason: r._id || 'unknown', count: r.count })),
      methods,
      avgMinutesToScan: timeRows[0] && timeRows[0].avg ? Math.round(timeRows[0].avg / 60000) : null,
      comments: { buyerGood: bg, buyerBad: bb, sellerGood: sg, sellerBad: sb },
    });
  } catch (err) {
    console.error('handover stats failed:', err.message);
    res.status(500).json({ error: 'Could not load statistics' });
  }
}

// GET /api/admin/handovers?filter=all|completed|active|expired|issues|comments&page=
async function list(req, res) {
  try {
    const filter = String(req.query.filter || 'all');
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const now = new Date();

    const q = {};
    if (filter === 'completed') q.status = 'completed';
    else if (filter === 'active') Object.assign(q, { status: 'shown', expiresAt: { $gt: now } });
    else if (filter === 'expired') Object.assign(q, { status: 'shown', expiresAt: { $lte: now } });
    else if (filter === 'issues') q.$or = [{ failedAttempts: { $gt: 0 } }, { buyerMood: 'bad' }, { sellerMood: 'bad' }];
    else if (filter === 'comments') {
      q.$or = [{ buyerMood: { $exists: true } }, { sellerMood: { $exists: true } }];
    }

    const [rows, total] = await Promise.all([
      Handover.find(q)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE)
        .limit(PAGE)
        .populate('listing', 'title')
        .populate('buyer', 'fullName email')
        .populate('seller', 'fullName')
        .lean(),
      Handover.countDocuments(q),
    ]);

    res.json({
      total,
      page,
      pages: Math.max(Math.ceil(total / PAGE), 1),
      handovers: rows.map((h) => ({
        _id: h._id,
        status: effectiveStatus(h, now),
        listing: h.listing ? { _id: h.listing._id, title: h.listing.title } : null,
        buyerName: h.buyer ? h.buyer.fullName : 'Deleted user',
        buyerEmail: h.buyer ? h.buyer.email : '',
        sellerName: h.seller ? h.seller.fullName : 'Deleted user',
        amount: h.amount,
        shownAt: h.shownAt,
        expiresAt: h.expiresAt,
        completedAt: h.completedAt,
        method: h.method || null,
        failedAttempts: h.failedAttempts || 0,
        buyerMood: h.buyerMood || null,
        buyerComment: h.buyerComment || '',
        sellerMood: h.sellerMood || null,
        sellerComment: h.sellerComment || '',
      })),
    });
  } catch (err) {
    console.error('handover list failed:', err.message);
    res.status(500).json({ error: 'Could not load handovers' });
  }
}

module.exports = { getSettings, updateSettings, getStats, list };