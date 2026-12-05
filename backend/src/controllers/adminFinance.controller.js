const Payment = require('../models/Payment');
const Listing = require('../models/Listing');
const User = require('../models/User');
const Settlement = require('../models/Settlement');
const AuditLog = require('../models/AuditLog');
const { notify } = require('../utils/notify');
const b2c = require('../utils/mpesaB2C');
const { normalizeKenyanPhone } = require('../utils/phone');
const {
  getFeeRates,
  setFeeRates,
  rateFor,
  isFeeConfigured,
  validateRates,
  FEE_BUCKETS,
} = require('../utils/financeSettings');
const { syncSettlements, calcFee, EXPECTED_STATUS } = require('../utils/finance');
// Indexes that speed up the finance queries. Safe to run on every start.
[
  [Payment, { status: 1, createdAt: 1 }],
  [Payment, { status: 1, updatedAt: 1 }],
  [Settlement, { type: 1, eventAt: 1 }],
  [Settlement, { status: 1, eventAt: 1 }],
  [Settlement, { type: 1, status: 1, paidAt: 1 }],
].forEach(([model, keys]) => {
  model.collection.createIndex(keys).catch((err) => console.error('Index skipped:', err.message));
});

const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = '+03:00'; // Kenya is UTC+3 all year
const TZ_OFFSET_MS = 3 * 60 * 60 * 1000;
const MAX_ROWS = 10000;
const TYPES = ['payout', 'refund'];
const STATUSES = ['due', 'paid'];
const REFERENCE_RX = /^[A-Z0-9][A-Z0-9\-_.]{3,29}$/;
// Money actually sent out. Every receipt counts (part payments included), dated by the time in the SMS.
// Older rows that were marked paid with a single code have no receipts, so they count once, on paidAt.
const SENT_EVENTS = {
  $cond: [
    { $gt: [{ $size: { $ifNull: ['$receipts', []] } }, 0] },
    {
      $map: {
        input: '$receipts',
        as: 'r',
        in: { amount: '$$r.amount', at: { $ifNull: ['$$r.paidAtSms', '$$r.addedAt'] } },
      },
    },
    {
      $cond: [{ $eq: ['$status', 'paid'] }, [{ amount: '$net', at: '$paidAt' }], []],
    },
  ],
};

function sentByDay(type, start, dayField) {
  return Settlement.aggregate([
    { $match: { type } },
    { $project: { events: SENT_EVENTS } },
    { $unwind: '$events' },
    { $match: { 'events.at': { $gte: start } } },
    { $group: { _id: dayField('$events.at'), total: { $sum: '$events.amount' } } },
  ]);
}

// ---------- helpers ----------

const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pageParams(query, defaultLimit = 20) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
}

function dayKey(date) {
  return new Date(date.getTime() + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

function dayStart(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return null;
  const d = new Date(`${s}T00:00:00+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function dayEnd(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return null;
  const d = new Date(`${s}T23:59:59.999+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Nairobi time, like 2026-10-12 14:05:09
function eat(d) {
  return d ? new Date(new Date(d).getTime() + TZ_OFFSET_MS).toISOString().replace('T', ' ').slice(0, 19) : '';
}

// Quotes cells that need it. Text starting with = + - @ gets a leading apostrophe so a
// spreadsheet can't run it as a formula.
function csvCell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

function sendCsv(res, filename, headers, rows) {
  const body = [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(`\uFEFF${body}\r\n`);
}

async function logAction(req, action, { targetType = 'payment', targetId, summary, reason, meta } = {}) {
  try {
    await AuditLog.create({
      admin: req.user._id,
      adminName: req.user.fullName,
      action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      summary,
      reason: reason || undefined,
      meta,
    });
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

// Payment amount, falling back to the listing price when amount wasn't stored
function amountStages() {
  return [
    {
      $lookup: {
        from: Listing.collection.name,
        localField: 'listing',
        foreignField: '_id',
        as: '_l',
      },
    },
    {
      $addFields: {
        _amt: {
          $ifNull: ['$amount', { $ifNull: [{ $arrayElemAt: ['$_l.price', 0] }, 0] }],
        },
      },
    },
  ];
}
// The fee rate for a held payment depends on the listing's category and the agreed amount
function heldRateExpr(rates) {
  const category = { $arrayElemAt: ['$_l.category', 0] };
  const pick = (list) => ({
    $switch: {
      branches: FEE_BUCKETS.slice(1).map((b, i) => ({
        case: { $lt: ['$_amt', b.min] },
        then: list[i] / 100,
      })),
      default: list[FEE_BUCKETS.length - 1] / 100,
    },
  });
  return { $cond: [{ $eq: [category, 'phone'] }, pick(rates.phone), pick(rates.general)] };
}

// Lists which rates changed, for the activity log
function describeChanges(before, after) {
  const names = { phone: 'Phones', general: 'Other items' };
  const out = [];
  ['phone', 'general'].forEach((cat) => {
    FEE_BUCKETS.forEach((b, i) => {
      if (before[cat][i] !== after[cat][i]) {
        out.push(`${names[cat]} ${b.label}: ${before[cat][i]}% to ${after[cat][i]}%`);
      }
    });
  });
  return out;
}

const LOG_FAILED_MESSAGE = 'Could not record this in the activity log, so nothing was saved. Please try again.';

// Writes the activity log entry and THROWS if it cannot be saved. Called BEFORE the action.
function logActionStrict(req, action, { targetType = 'payment', targetId, summary, reason, meta } = {}) {
  return AuditLog.create({
    admin: req.user._id,
    adminName: req.user.fullName,
    action,
    targetType,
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

// After re-pricing unsent payouts, puts the real count in the fee log entry
async function finishFeeLog(entry, applyToDue, updated) {
  if (!applyToDue) return;
  try {
    const doc = await AuditLog.findById(entry._id).select('summary').lean();
    if (!doc) return;
    await AuditLog.updateOne(
      { _id: entry._id },
      {
        $set: {
          summary: String(doc.summary).replace(
            ' (applying to unsent payouts)',
            ` (also applied to ${updated} unsent payout${updated === 1 ? '' : 's'})`
          ),
          'meta.updated': updated,
        },
      }
    );
  } catch (err) {
    console.error('Audit log update failed:', err.message);
  }
}

// Used where the old best-effort log call is replaced by the strict one above
async function noLog() {}

const SETTLEMENT_POPULATE = [
  { path: 'payment', select: 'checkoutRequestId mpesaReceipt phone status amount askingPrice' },
  { path: 'listing', select: 'title category' },
  { path: 'seller', select: 'fullName email phone' },
  { path: 'buyer', select: 'fullName email phone' },
];

function person(u) {
  return u ? { _id: u._id, fullName: u.fullName, email: u.email, phone: u.phone || '' } : null;
}

function shapeSettlement(s) {
  const payment = s.payment && s.payment.checkoutRequestId ? s.payment : null;
  const listing = s.listing && typeof s.listing.title === 'string' ? s.listing : null;
  const seller = s.seller && s.seller.fullName ? s.seller : null;
  const buyer = s.buyer && s.buyer.fullName ? s.buyer : null;
  const isRefund = s.type === 'refund';
  const receiptList = Array.isArray(s.receipts) ? s.receipts : [];
  const paidSoFar = receiptList.reduce((n, r) => n + (Number(r.amount) || 0), 0);
  const remaining = s.status === 'due' ? Math.max(s.net - paidSoFar, 0) : 0;

  // Payouts go to the seller's phone. Refunds go back to the number that paid.
  const sendTo = isRefund
    ? {
        name: buyer ? buyer.fullName : 'Deleted user',
        phone: (payment && payment.phone) || (buyer && buyer.phone) || '',
      }
    : {
        name: seller ? seller.fullName : 'Unknown seller',
        phone: (seller && seller.phone) || '',
      };

  return {
    _id: s._id,
    type: s.type,
    status: s.status,
    category: s.category || (listing && listing.category) || '',
    gross: s.gross,
    askingPrice: payment && payment.askingPrice != null ? payment.askingPrice : null,
    feePercent: s.feePercent || 0,
    fee: s.fee || 0,
    net: s.net,
    reference: receiptList.length ? receiptList.map((r) => r.code).join(', ') : s.reference || '',
    receipts: receiptList.map((r) => ({
      _id: r._id,
      code: r.code,
      amount: r.amount,
      phone: r.phone || '',
      recipientName: r.recipientName || '',
      paidAtSms: r.paidAtSms || null,
      cost: r.cost || 0,
      manual: !!r.manual,
      partial: !!r.partial,
      overridden: !!r.overridden,
      overrideReason: r.overrideReason || '',
      rawText: r.rawText || '',
      addedByName: r.addedByName || '',
      addedAt: r.addedAt || null,
    })),
    paidSoFar,
    remaining,
    note: s.note || '',
        via: s.via || '',
    transfer: {
      state: (s.transfer && s.transfer.state) || '',
      message: (s.transfer && s.transfer.message) || '',
      initiatedAt: (s.transfer && s.transfer.initiatedAt) || null,
      attempts: (s.transfer && s.transfer.attempts) || 0,
    },
    eventAt: s.eventAt,
    paidAt: s.paidAt || null,
    paidByName: s.paidByName || '',
    paymentStatus: payment ? payment.status : null,
    mismatch: (s.status === 'paid' || paidSoFar > 0) && !!payment && payment.status !== EXPECTED_STATUS[s.type],
    mpesaReceipt: payment ? payment.mpesaReceipt || '' : '',
    checkoutRequestId: payment ? payment.checkoutRequestId : '',
    listing: listing ? { _id: listing._id, title: listing.title } : null,
    seller: person(seller),
    buyer: person(buyer),
    sendTo,
  };
}

// ---------- overview ----------

// GET /api/admin/finance/overview
async function getOverview(req, res) {
  try {
    await syncSettlements();
    const [rates, configured] = await Promise.all([getFeeRates(), isFeeConfigured()]);

    const now = Date.now();
    const d3 = new Date(now - 3 * DAY_MS);
    const d7 = new Date(now - 7 * DAY_MS);
    const d30 = new Date(now - 30 * DAY_MS);

        // The fee rate for a held payment depends on the listing's category and the agreed amount
    const rateExpr = heldRateExpr(rates);

    const paidSince = (since) => ({
      $cond: [{ $and: [{ $eq: ['$status', 'paid'] }, { $gte: ['$paidAt', since] }] }, '$net', 0],
    });

    const [heldRows, setRows, noReceipt, needsReview, changedRows, owedBySeller, byCategory] = await Promise.all([
      // Money being held, and the fee we would keep from it
      Payment.aggregate([
        { $match: { status: 'held' } },
        ...amountStages(),
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            total: { $sum: '$_amt' },
            fee: { $sum: { $floor: { $add: [{ $multiply: ['$_amt', rateExpr] }, 0.5] } } },
            overdue: { $sum: { $cond: [{ $lt: ['$updatedAt', d3] }, 1, 0] } },
          },
        },
      ]),
      // Payouts and refunds, split by status
      Settlement.aggregate([
        {
          $group: {
            _id: { type: '$type', status: '$status' },
            count: { $sum: 1 },
            gross: { $sum: '$gross' },
            fee: { $sum: '$fee' },
            net: {
              $sum: {
                $cond: [
                  { $eq: ['$status', 'due'] },
                  { $max: [0, { $subtract: ['$net', { $ifNull: ['$paidTotal', 0] }] }] },
                  '$net',
                ],
              },
            },
            last7: { $sum: paidSince(d7) },
            last30: { $sum: paidSince(d30) },
            feeLast30: { $sum: { $cond: [{ $gte: ['$eventAt', d30] }, '$fee', 0] } },
            overdue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$status', 'due'] }, { $lt: ['$eventAt', d3] }] }, 1, 0],
              },
            },
          },
        },
      ]),
      // Marked as paid but no M-Pesa receipt on file
      Payment.countDocuments({
        status: { $in: ['held', 'released'] },
        $or: [{ mpesaReceipt: { $exists: false } }, { mpesaReceipt: null }, { mpesaReceipt: '' }],
      }),
      Payment.countDocuments({ needsReview: true }),
      // Already sent out, but the payment status was changed afterwards
      Settlement.aggregate([
        { $match: { status: 'paid' } },
        {
          $lookup: {
            from: Payment.collection.name,
            localField: 'payment',
            foreignField: '_id',
            as: '_p',
          },
        },
        { $match: { '_p.0': { $exists: true } } },
        { $addFields: { _ps: { $arrayElemAt: ['$_p.status', 0] } } },
        {
          $match: {
            $expr: {
              $ne: ['$_ps', { $cond: [{ $eq: ['$type', 'payout'] }, 'released', 'refunded'] }],
            },
          },
        },
        { $count: 'n' },
      ]),
      // Who is owed the most
      Settlement.aggregate([
        { $match: { type: 'payout', status: 'due', seller: { $exists: true, $ne: null } } },
        {
          $group: {
            _id: '$seller',
            count: { $sum: 1 },
            net: { $sum: { $max: [0, { $subtract: ['$net', { $ifNull: ['$paidTotal', 0] }] }] } },
            oldest: { $min: '$eventAt' },
          },
        },
        { $sort: { net: -1 } },
        { $limit: 8 },
        {
          $lookup: {
            from: User.collection.name,
            localField: '_id',
            foreignField: '_id',
            as: '_u',
          },
        },
        {
          $project: {
            count: 1,
            net: 1,
            oldest: 1,
            name: { $arrayElemAt: ['$_u.fullName', 0] },
            phone: { $arrayElemAt: ['$_u.phone', 0] },
          },
        },
      ]),
      // Released sales and the fees earned, split by listing category
      Settlement.aggregate([
        { $match: { type: 'payout' } },
        {
          $group: {
            _id: { $ifNull: ['$category', 'other'] },
            count: { $sum: 1 },
            gross: { $sum: '$gross' },
            fee: { $sum: '$fee' },
          },
        },
        { $sort: { fee: -1 } },
      ]),
    ]);

    const empty = { count: 0, gross: 0, fee: 0, net: 0, last7: 0, last30: 0, feeLast30: 0, overdue: 0 };
    const pick = (type, status) =>
      setRows.find((r) => r._id.type === type && r._id.status === status) || empty;

    const sentRows = await Settlement.aggregate([
      { $project: { type: 1, events: SENT_EVENTS } },
      { $unwind: '$events' },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$events.amount' },
          last7: { $sum: { $cond: [{ $gte: ['$events.at', d7] }, '$events.amount', 0] } },
          last30: { $sum: { $cond: [{ $gte: ['$events.at', d30] }, '$events.amount', 0] } },
        },
      },
    ]);
    const sentOf = (type) => sentRows.find((r) => r._id === type) || { total: 0, last7: 0, last30: 0 };
    const sentPayout = sentOf('payout');
    const sentRefund = sentOf('refund');

    const H = heldRows[0] || { count: 0, total: 0, fee: 0, overdue: 0 };
    const payoutsDue = pick('payout', 'due');
    const payoutsPaid = pick('payout', 'paid');
    const refundsDue = pick('refund', 'due');
    const refundsPaid = pick('refund', 'paid');
        const stuckBefore = new Date(now - 5 * 60 * 1000);
    const [stuckTransfers, failedTransfers] = await Promise.all([
      Settlement.countDocuments({
        status: 'due',
        'transfer.state': 'sending',
        'transfer.initiatedAt': { $lt: stuckBefore },
      }),
      Settlement.countDocuments({ status: 'due', 'transfer.state': 'failed' }),
    ]);

    res.json({
      feeRates: rates,
            feeBuckets: FEE_BUCKETS,
                  b2c: b2c.status(),
      transfers: { stuck: stuckTransfers, failed: failedTransfers },
      feeConfigured: configured,
      held: {
        count: H.count,
        total: H.total,
        fee: H.fee,
        payout: H.total - H.fee,
        overdue: H.overdue,
      },
      payoutsDue: {
        count: payoutsDue.count,
        gross: payoutsDue.gross,
        fee: payoutsDue.fee,
        net: payoutsDue.net,
        overdue: payoutsDue.overdue,
      },
      payoutsPaid: {
        count: payoutsPaid.count,
        net: sentPayout.total,
        last7: sentPayout.last7,
        last30: sentPayout.last30,
      },
      refundsDue: { count: refundsDue.count, total: refundsDue.net, overdue: refundsDue.overdue },
      refundsPaid: { count: refundsPaid.count, total: sentRefund.total, last30: sentRefund.last30 },
      fees: {
        earned: payoutsDue.fee + payoutsPaid.fee,
        last30: payoutsDue.feeLast30 + payoutsPaid.feeLast30,
        expected: H.fee,
      },
      byCategory: byCategory.map((c) => ({
        category: c._id,
        count: c.count,
        gross: c.gross,
        fee: c.fee,
      })),
      // Money that belongs to buyers and sellers, not to us
      owedToOthers: H.total + payoutsDue.net + refundsDue.net,
      alerts: {
        noReceipt,
        needsReview,
        changedAfterPaid: changedRows[0] ? changedRows[0].n : 0,
      },
      owedBySeller: owedBySeller.map((r) => ({
        sellerId: r._id,
        name: r.name || 'Deleted user',
        phone: r.phone || '',
        count: r.count,
        net: r.net,
        oldest: r.oldest,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- lists ----------

// GET /api/admin/finance/settlements?type=&status=&search=&page=
async function getSettlements(req, res) {
  try {
    await syncSettlements();
    const { type = 'all', status = 'all', search = '' } = req.query;
    const { page, limit, skip } = pageParams(req.query);

    const and = [];
    if (TYPES.includes(type)) and.push({ type });
    if (STATUSES.includes(status)) and.push({ status });

    const term = String(search).trim().slice(0, 60);
    if (term) {
      const rx = new RegExp(escapeRegex(term), 'i');
      const normalized = normalizeKenyanPhone(term);
      const userOr = [{ fullName: rx }, { email: rx }, { phone: rx }];
      if (normalized) userOr.push({ phone: normalized });

      const [users, listings, payments] = await Promise.all([
        User.find({ $or: userOr }).select('_id').limit(50).lean(),
        Listing.find({ title: rx }).select('_id').limit(50).lean(),
        Payment.find({
          $or: [{ checkoutRequestId: rx }, { mpesaReceipt: rx }, { phone: normalized || rx }],
        })
          .select('_id')
          .limit(50)
          .lean(),
      ]);
      const or = [{ reference: rx }, { 'receipts.code': rx }];
      if (users.length) {
        const ids = users.map((u) => u._id);
        or.push({ seller: { $in: ids } }, { buyer: { $in: ids } });
      }
      if (listings.length) or.push({ listing: { $in: listings.map((l) => l._id) } });
      if (payments.length) or.push({ payment: { $in: payments.map((p) => p._id) } });
      and.push({ $or: or });
    }
    const query = and.length ? { $and: and } : {};

    // Oldest first for money still owed, newest first for what has been sent
    const sort =
      status === 'due' ? { eventAt: 1 } : status === 'paid' ? { paidAt: -1 } : { eventAt: -1 };

    const [rows, total] = await Promise.all([
      Settlement.find(query).sort(sort).skip(skip).limit(limit).populate(SETTLEMENT_POPULATE).lean(),
      Settlement.countDocuments(query),
    ]);

    res.json({
      settlements: rows.map(shapeSettlement),
      total,
      page,
      pages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// GET /api/admin/finance/held?page=   (money being held, longest first)
async function getHeld(req, res) {
  try {
    const { page, limit, skip } = pageParams(req.query);
    const rates = await getFeeRates();

    const [rows, total] = await Promise.all([
      Payment.find({ status: 'held' })
        .sort({ updatedAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'listing',
          select: 'title price seller category',
          populate: { path: 'seller', select: 'fullName phone' },
        })
        .populate('buyer', 'fullName')
        .lean(),
      Payment.countDocuments({ status: 'held' }),
    ]);

    const payments = rows.map((p) => {
      const listing = p.listing && typeof p.listing.title === 'string' ? p.listing : null;
      const amount = p.amount != null ? p.amount : listing ? listing.price : 0;
            const rate = rateFor(rates, listing ? listing.category : undefined, amount);
      const fee = calcFee(amount, rate);
      return {
        _id: p._id,
        checkoutRequestId: p.checkoutRequestId,
        amount,
        askingPrice: p.askingPrice != null ? p.askingPrice : null,
        category: listing ? listing.category : '',
        feePercent: rate,
        fee,
        sellerGets: amount - fee,
        heldSince: p.updatedAt,
        daysHeld: Math.floor((Date.now() - new Date(p.updatedAt).getTime()) / DAY_MS),
        mpesaReceipt: p.mpesaReceipt || '',
        needsReview: !!p.needsReview,
        listing: listing ? { _id: listing._id, title: listing.title } : null,
        buyerName: p.buyer && p.buyer.fullName ? p.buyer.fullName : 'Deleted user',
        sellerName: listing && listing.seller && listing.seller.fullName ? listing.seller.fullName : 'Unknown',
        sellerPhone: listing && listing.seller && listing.seller.phone ? listing.seller.phone : '',
      };
    });

    res.json({ payments, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- trends ----------

const trendsCache = new Map();
const TRENDS_TTL_MS = 60 * 1000;

// GET /api/admin/finance/trends?days=7|30|90
async function getTrends(req, res) {
  try {
    const asked = parseInt(req.query.days, 10);
    const days = [7, 30, 90].includes(asked) ? asked : 30;

    const hit = trendsCache.get(days);
    if (hit && Date.now() - hit.at < TRENDS_TTL_MS) return res.json(hit.data);

    const keys = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      keys.push(dayKey(new Date(Date.now() - i * DAY_MS)));
    }
    const start = new Date(`${keys[0]}T00:00:00+03:00`);

    const dayField = (field) => ({
      $dateToString: { format: '%Y-%m-%d', date: field, timezone: TZ },
    });
    const toMap = (rows) => new Map(rows.map((r) => [r._id, r.total]));

    const inMatch = { createdAt: { $gte: start }, status: { $in: ['held', 'released', 'refunded'] } };
    const [inRows, inOldRows, feeRows, paidRows, refundRows] = await Promise.all([
      Payment.aggregate([
        { $match: { ...inMatch, amount: { $ne: null } } },
        { $group: { _id: dayField('$createdAt'), total: { $sum: '$amount' } } },
      ]),
      Payment.aggregate([
        { $match: { ...inMatch, amount: null } },
        ...amountStages(),
        { $group: { _id: dayField('$createdAt'), total: { $sum: '$_amt' } } },
      ]),
      Settlement.aggregate([
        { $match: { type: 'payout', eventAt: { $gte: start } } },
        { $group: { _id: dayField('$eventAt'), total: { $sum: '$fee' } } },
      ]),
      sentByDay('payout', start, dayField),
      sentByDay('refund', start, dayField),
    ]);

    const moneyIn = toMap(inRows);
    inOldRows.forEach((r) => moneyIn.set(r._id, (moneyIn.get(r._id) || 0) + r.total));
    const fees = toMap(feeRows);
    const paidOut = toMap(paidRows);
    const refunded = toMap(refundRows);

        const data = {
      days,
      series: keys.map((date) => ({
        date,
        moneyIn: moneyIn.get(date) || 0,
        fees: fees.get(date) || 0,
        paidOut: paidOut.get(date) || 0,
        refunded: refunded.get(date) || 0,
      })),
    };
    trendsCache.set(days, { at: Date.now(), data });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- fee ----------

// PATCH /api/admin/finance/settings/fee  { rates: { phone: [...], general: [...] }, reason, applyToDue }
async function setFee(req, res) {
  try {
    const checked = validateRates(req.body?.rates);
    if (checked.error) return res.status(400).json({ error: checked.error });
    const rates = checked.rates;
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    const applyToDue = req.body?.applyToDue === true;
    if (reason.length < 3) {
      return res.status(400).json({ error: 'Please give a reason for this change' });
    }

    const [before, configured] = await Promise.all([getFeeRates(), isFeeConfigured()]);
    const changes = describeChanges(before, rates);
    if (configured && changes.length === 0 && !applyToDue) {
      return res.status(400).json({ error: 'Those are already the current fees' });
    }

    // Record it in the activity log FIRST. If that fails, no fee is changed.
    const shownFirst = changes.slice(0, 8).join('; ');
    const moreFirst = changes.length > 8 ? ` and ${changes.length - 8} more` : '';
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'settings.fee_rate', {
        targetType: 'settings',
        summary: `Fees changed${changes.length ? `: ${shownFirst}${moreFirst}` : ''}${
          applyToDue ? ' (applying to unsent payouts)' : ''
        }`,
        reason,
        meta: { from: before, to: rates, applyToDue },
      });
    } catch (err) {
      console.error('Audit log failed, fees not changed:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }
    try {
      await setFeeRates(rates);
    } catch (err) {
      await markLogFailed(logEntry, 'error');
      throw err;
    }

    // Optionally re-price payouts that have not been sent yet (rows already sent never change)
    let updated = 0;
    if (applyToDue) {
      const due = await Settlement.find({ type: 'payout', status: 'due', paidTotal: { $not: { $gt: 0 } } })
        .select('gross category listing')
        .populate('listing', 'category')
        .lean();
      if (due.length) {
        const ops = due.map((d) => {
          const category = d.category || (d.listing && d.listing.category) || undefined;
          const rate = rateFor(rates, category, d.gross);
          const fee = calcFee(d.gross, rate);
          const set = { feePercent: rate, fee, net: d.gross - fee };
          if (category) set.category = category;
          return {
            updateOne: {
              filter: { _id: d._id, status: 'due', type: 'payout', 'transfer.state': { $ne: 'sending' } },
              update: { $set: set },
            },
          };
        });
        const result = await Settlement.bulkWrite(ops, { ordered: false });
        updated = result.modifiedCount || 0;
      }
    }

    const shown = changes.slice(0, 8).join('; ');
    const more = changes.length > 8 ? ` and ${changes.length - 8} more` : '';
    await finishFeeLog(logEntry, applyToDue, updated, {
      targetType: 'settings',
      summary: `Fees changed${changes.length ? `: ${shown}${more}` : ''}${
        applyToDue ? ` (also applied to ${updated} unsent payout${updated === 1 ? '' : 's'})` : ''
      }`,
      reason,
      meta: { from: before, to: rates, applyToDue, updated },
    });

    res.json({
      feeRates: rates,
      updated,
      message: `Fees saved (${changes.length} rate${changes.length === 1 ? '' : 's'} changed).${
        applyToDue
          ? ` ${updated} unsent payout${updated === 1 ? '' : 's'} updated.`
          : ' They apply to payments released from now on.'
      }`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
// ---------- mark as sent / undo ----------



// POST /api/admin/finance/settlements/:id/undo  { reason }
async function undoPaid(req, res) {
  try {
    const id = String(req.params.id);
    if (!isId(id)) return res.status(400).json({ error: 'Invalid record id' });
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    if (reason.length < 3) return res.status(400).json({ error: 'Please give a reason' });

    const s = await Settlement.findById(id);
    if (!s) return res.status(404).json({ error: 'Record not found' });
    if (s.status !== 'paid') return res.status(409).json({ error: 'This is not marked as sent' });
        if (s.via === 'mpesa') {
      return res.status(409).json({
        error: 'This was sent through M-Pesa, so the money has already left your account. It cannot be undone here.',
      });
    }

    const previousCode = s.reference;

    // Record it in the activity log FIRST. If that fails, nothing is changed.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'payment.settlement_undo', {
        targetId: s.payment,
        summary: `Moved a ${s.type} of KES ${s.net} back to "to send"${previousCode ? ` (was code ${previousCode})` : ''}`,
        reason,
        meta: { settlementId: s._id, previousCode: previousCode || null },
      });
    } catch (err) {
      console.error('Audit log failed, undo not done:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }
    const done = await Settlement.findOneAndUpdate(
      { _id: s._id, status: 'paid' },
      {
        $set: { status: 'due' },
        $unset: { reference: 1, paidAt: 1, paidBy: 1, paidByName: 1, note: 1 },
      },
      { new: true }
    );
    if (!done) {
      await markLogFailed(logEntry, 'record changed');
      return res.status(409).json({ error: 'This record changed. Refresh and try again.' });
    }

    await noLog(req, 'payment.settlement_undo', {
      targetId: done.payment,
      summary: `Moved a ${done.type} of KES ${done.net} back to "to send"${previousCode ? ` (was code ${previousCode})` : ''}`,
      reason,
      meta: { settlementId: done._id, previousCode: previousCode || null },
    });

    res.json({ ok: true, message: 'Moved back to "to send".' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- CSV export ----------

// GET /api/admin/export/finance.csv?type=&status=&from=YYYY-MM-DD&to=YYYY-MM-DD
async function exportFinance(req, res) {
  try {
    await syncSettlements();
    const { type = 'all', status = 'all', from = '', to = '' } = req.query;

    const query = {};
    if (TYPES.includes(type)) query.type = type;
    if (STATUSES.includes(status)) query.status = status;

    const start = dayStart(from);
    const end = dayEnd(to);
    if (from && !start) return res.status(400).json({ error: 'Invalid start date' });
    if (to && !end) return res.status(400).json({ error: 'Invalid end date' });
    if (start || end) {
      query.eventAt = {};
      if (start) query.eventAt.$gte = start;
      if (end) query.eventAt.$lte = end;
    }

    const total = await Settlement.countDocuments(query);
    if (total > MAX_ROWS) {
      return res.status(400).json({
        error: `That is ${total} records, more than the ${MAX_ROWS} limit. Narrow the dates.`,
      });
    }

    const rows = await Settlement.find(query)
      .sort({ eventAt: -1 })
      .populate(SETTLEMENT_POPULATE)
      .lean();

    const headers = [
      'Released or refunded (EAT)',
      'Type',
      'Status',
      'Listing',
      'Category',
      'Seller',
      'Buyer',
      'Send to',
      'Send to phone',
      'Asking price (KES)',
      'Agreed price paid (KES)',
      'Fee %',
      'Fee (KES)',
      'To send (KES)',
      'Confirmation code',
      'Sent (EAT)',
      'Sent by',
      'Buyer M-Pesa receipt',
      'Checkout ID',
    ];

    const out = rows.map((r) => {
      const s = shapeSettlement(r);
      const categoryLabel = s.category === 'phone' ? 'Phone' : s.category ? 'Other item' : '';
      return [
        eat(s.eventAt),
        s.type === 'refund' ? 'Refund' : 'Payout',
        s.status === 'paid' ? 'Sent' : 'To send',
        s.listing ? s.listing.title : 'Deleted listing',
        categoryLabel,
        s.seller ? s.seller.fullName : '',
        s.buyer ? s.buyer.fullName : 'Deleted user',
        s.sendTo.name,
        s.sendTo.phone,
        s.askingPrice,
        s.gross,
        s.feePercent,
        s.fee,
        s.net,
        s.reference,
        eat(s.paidAt),
        s.paidByName,
        s.mpesaReceipt,
        s.checkoutRequestId,
      ];
    });

    await logAction(req, 'export.finance', {
      targetType: 'export',
      summary: `Exported ${out.length} finance records to CSV`,
      meta: { rows: out.length, type, status, from: from || null, to: to || null },
    });

    sendCsv(res, 'safeswap-finance.csv', headers, out);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getOverview,
  getSettlements,
  getHeld,
  getTrends,
  setFee,
  undoPaid,
  exportFinance,
};