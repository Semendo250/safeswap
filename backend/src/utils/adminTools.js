// Live data tools for admin mode. Read-only. Results come straight from the database
// and are NOT sent to the AI.
const Listing = require('../models/Listing');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Dispute = require('../models/Dispute');
const Report = require('../models/Report');
const {
  getNeedsAttention,
  getMoneyOverview,
  getTrends,
  getOffersStats,
} = require('../controllers/adminStats.controller');
const { AsyncLocalStorage } = require('async_hooks');
const { hasPermission, ROLES, describeRole } = require('./adminPermissions');

// Remembers which admin is asking, for the whole life of one request
const asker = new AsyncLocalStorage();

const EAT_MS = 3 * 60 * 60 * 1000;

// Runs an Express handler and captures what it would have sent back
function callHandler(handler, query = {}) {
  return new Promise((resolve) => {
    const res = { status() { return res; }, json: (data) => resolve(data) };
    const user = (asker.getStore() || {}).user; // the real admin, so controllers check the real role
    Promise.resolve(handler({ query, params: {}, body: {}, user }, res)).catch(() => resolve(null));
  });
}

// Loads a controller function only when needed, so one missing file never breaks the others
function ctl(file, fn) {
  try {
    return require(`../controllers/${file}`)[fn] || null;
  } catch (e) {
    return null;
  }
}

async function load(file, fn, query) {
  const handler = ctl(file, fn);
  if (!handler) return null;
  const data = await callHandler(handler, query || {});
  if (!data || data.error) return null;
  return data;
}

const unavailable = (title) => ({ reply: `I could not load ${title} right now. Please try again in a moment.` });
const num = (v) => Number(v) || 0;

const NO_ACCESS = { reply: 'You do not have access to that. Ask the owner if you need it.' };
const MONEY_PERMS = ['finance.view', 'payments.view'];
const LOOKUP_PERMS = {
  User: ['users.manage'],
  Listing: ['listings.manage', 'flagged.manage'],
  Payment: MONEY_PERMS,
  Complaint: ['complaints.manage'],
  Report: ['reports.manage'],
};
function currentUser() {
  return (asker.getStore() || {}).user;
}
// True if the admin asking right now has ANY of these permissions
function can(...perms) {
  const user = currentUser();
  return perms.some((p) => hasPermission(user, p));
}

function kes(n) {
  return `KES ${Math.round(Number(n) || 0).toLocaleString('en-KE')}`;
}

function day(d) {
  return d ? new Date(new Date(d).getTime() + EAT_MS).toISOString().slice(0, 10) : '-';
}

function label(s) {
  return String(s || '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function cut(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 3)}...` : t;
}

const LINK = {
  dashboard: { label: 'Dashboard', to: '/admin' },
  users: { label: 'Users', to: '/admin/users' },
  listings: { label: 'All listings', to: '/admin/listings' },
  flagged: { label: 'Flagged queue', to: '/admin/flagged' },
  verification: { label: 'Verification queue', to: '/admin/verification' },
  payments: { label: 'Payments', to: '/admin/payments' },
  finance: { label: 'Finance', to: '/admin/finance' },
  blacklist: { label: 'IMEI blacklist', to: '/admin/blacklist' },
  disputes: { label: 'Complaints', to: '/admin/disputes' },
  offers: { label: 'Offers', to: '/admin/offers' },
  broadcast: { label: 'Broadcast', to: '/admin/broadcast' },
  safeZones: { label: 'Meetup spots', to: '/admin/safe-zones' },
  activity: { label: 'Activity log', to: '/admin/activity' },
  reports: { label: 'Reports', to: '/admin/reports' },
  reviews: { label: 'Reviews', to: '/admin/reviews' },
  blocks: { label: 'Blocks', to: '/admin/blocks' },
  requests: { label: 'Buy requests', to: '/admin/requests' },
  assistant: { label: 'Assistant stats', to: '/admin/assistant' },
  admins: { label: 'Admins', to: '/admin/admins' },
};

// ---------- 1. What needs attention ----------
// [key, link, link label, text, permissions that may see it]
const ATTENTION_ITEMS = [
  ['pendingListings', '/admin/flagged', 'Flagged queue', 'listings waiting for review', ['flagged.manage']],
  ['openReports', '/admin/reports', 'Reports', 'open reports', ['reports.manage']],
  ['openDisputes', '/admin/disputes', 'Complaints', 'complaints waiting for you', ['complaints.manage']],
  ['heldOverThreeDays', '/admin/payments', 'Payments', 'payments held for over 3 days', MONEY_PERMS],
  ['stuckPending', '/admin/payments', 'Payments', 'payments pending for over 30 minutes', MONEY_PERMS],
  ['reviewPayments', '/admin/payments', 'Payments', 'payments flagged for review', MONEY_PERMS],
  ['offerFlags', '/admin/offers', 'Offers', 'flagged offers', ['offers.view']],
];

async function attentionReply() {
  const d = await callHandler(getNeedsAttention);
  if (!d || d.error) return unavailable('the dashboard numbers');

  const lines = [];
  const links = [];
  const addLink = (lbl, to) => {
    if (!links.some((l) => l.to === to)) links.push({ label: lbl, to });
  };

  // Every new account waits for manual approval (email codes are off)
  if (can('users.manage', 'verification.manage')) {
    let waiting = 0;
    try {
      waiting = await User.countDocuments({
        emailVerified: false,
        isBanned: { $ne: true },
        fallbackRejected: { $ne: true },
      });
    } catch (e) {
      waiting = d.pendingVerifications || 0;
    }
    if (waiting > 0) {
      const idCount = can('verification.manage') ? d.pendingVerifications || 0 : 0;
      lines.push(`• ${waiting} account(s) waiting for approval${idCount > 0 ? ` (${idCount} need an ID photo check)` : ''}`);
      if (can('users.manage')) addLink('Users', '/admin/users');
      if (idCount > 0) addLink('Verification queue', '/admin/verification');
    }
  }

  for (const [key, to, lbl, text, perms] of ATTENTION_ITEMS) {
    if (!can(...perms)) continue;
    const n = d[key] || 0;
    if (n > 0) {
      lines.push(`• ${n} ${text}`);
      addLink(lbl, to);
    }
  }
  if (lines.length === 0) {
    return { reply: 'Nothing needs your attention right now. All queues are clear.' };
  }
  const held = d.heldTotal && can(...MONEY_PERMS) ? `\n\n${d.heldTotal} payment(s) are currently held in total.` : '';
  return { reply: `Here is what needs your attention:\n${lines.join('\n')}${held}`, links };
}

// ---------- 2. Money overview ----------
async function moneyReply() {
  if (!can(...MONEY_PERMS)) return NO_ACCESS;
  const m = await callHandler(getMoneyOverview);
  if (!m || m.error) return unavailable('the money overview');
  const row = (s) => m[s] || { count: 0, total: 0, last7: 0, last30: 0 };
  const lines = [
    `Held: ${row('held').count} payments, ${kes(row('held').total)}`,
    `Released: ${row('released').count} payments, ${kes(row('released').total)} (last 7 days ${kes(row('released').last7)}, last 30 days ${kes(row('released').last30)})`,
    `Pending: ${row('pending').count} payments, ${kes(row('pending').total)}`,
    `Refunded: ${row('refunded').count} payments, ${kes(row('refunded').total)}`,
    `Failed: ${row('failed').count} payments`,
  ];
  return { reply: `Money overview:\n${lines.join('\n')}`, links: [LINK.finance] };
}

// ---------- 3. ID lookup (read-only) ----------
// field entry: [key, label] or [key, label, 'money']
function show(doc, fields) {
  const lines = [];
  for (const [key, lbl, kind] of fields) {
    let v = doc[key];
    if (v === undefined || v === null || v === '') continue;
    if (v instanceof Date) {
      v = new Date(v.getTime() + EAT_MS).toISOString().slice(0, 16).replace('T', ' ') + ' EAT';
    } else if (typeof v === 'boolean') {
      v = v ? 'yes' : 'no';
    } else if (typeof v === 'object') {
      if (Array.isArray(v) || !v._bsontype) continue;
      v = String(v);
    } else if (kind === 'money') {
      v = kes(v);
    }
    lines.push(`${lbl}: ${v}`);
  }
  return lines;
}

// Only fields in these lists are ever shown. A field that is missing from a record is skipped.
const LOOKUPS = [
  {
    kind: 'User', model: User, link: LINK.users,
    fields: [['fullName', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['role', 'Role'],
      ['emailVerified', 'Approved'], ['isBanned', 'Banned'], ['verificationPath', 'Verification path'],
      ['fallbackApproved', 'ID approved'], ['fallbackRejected', 'ID rejected'], ['trustScore', 'Trust score'],
      ['completedSales', 'Completed sales'], ['reportCount', 'Reports against'], ['createdAt', 'Joined']],
  },
  {
    kind: 'Listing', model: Listing, link: LINK.listings,
    fields: [['title', 'Title'], ['price', 'Price', 'money'], ['category', 'Category'], ['status', 'Status'],
      ['imeiStatus', 'IMEI status'], ['reportCount', 'Reports'], ['meetupSafeZone', 'Meetup spot'],
      ['seller', 'Seller ID'], ['createdAt', 'Posted']],
  },
  {
    kind: 'Payment', model: Payment, link: LINK.payments,
    fields: [['status', 'Status'], ['amount', 'Amount paid', 'money'], ['askingPrice', 'Asking price', 'money'],
      ['mpesaReceipt', 'M-Pesa receipt'], ['needsReview', 'Needs review'], ['reviewNote', 'Review note'],
      ['resultDesc', 'M-Pesa message'], ['listing', 'Listing ID'], ['buyer', 'Buyer ID'],
      ['createdAt', 'Created'], ['updatedAt', 'Last update']],
  },
  {
    kind: 'Complaint', model: Dispute, link: LINK.disputes,
    fields: [['ref', 'Reference'], ['subject', 'Subject'], ['source', 'Source'], ['status', 'Status'],
      ['priority', 'Priority'], ['lastMessageFrom', 'Last message from'], ['resolution', 'Resolution'],
      ['createdAt', 'Opened'], ['updatedAt', 'Last update']],
  },
  {
    kind: 'Report', model: Report, link: LINK.reports,
    fields: [['reason', 'Reason'], ['status', 'Status'], ['details', 'Details'], ['listing', 'Listing ID'],
      ['reportedBy', 'Reported by (user ID)'], ['createdAt', 'Reported']],
  },
];

function formatLookup(l, doc, lbl) {
  const lines = show(doc, l.fields);
  return {
    reply: `${l.kind} ${lbl}\n${lines.length ? lines.join('\n') : 'No readable fields found.'}\n\n(Read-only summary. Open the page below to take action.)`,
    links: [l.link],
  };
}

async function lookupReply(id) {
  for (const l of LOOKUPS) {
    let doc = null;
    try {
      doc = await l.model.findById(id).lean();
    } catch (e) {
      doc = null;
    }
    if (doc) return can(...(LOOKUP_PERMS[l.kind] || [])) ? formatLookup(l, doc, id) : NO_ACCESS;
  }
  return { reply: `I could not find anything with the ID ${id}. Check that you copied all 24 characters.` };
}

// Complaint reference codes like D-7K3QX
async function lookupRef(code) {
  if (!can('complaints.manage')) return NO_ACCESS;
  const l = LOOKUPS.find((x) => x.kind === 'Complaint');
  const doc = await Dispute.findOne({ ref: code.toUpperCase() }).lean();
  if (!doc) return { reply: `I could not find a complaint with the reference ${code.toUpperCase()}.` };
  return formatLookup(l, doc, code.toUpperCase());
}

// ---------- 4. Other admin pages (read-only) ----------

// Turns any JSON a dashboard page returns into short readable lines (used when the shape is unknown)
function brief(v) {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return day(v);
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'string') return cut(v, 60);
  return null;
}

function oneLine(o) {
  return Object.entries(o)
    .map(([k, v]) => {
      const b = brief(v);
      return b == null ? null : `${label(k)} ${b}`;
    })
    .filter(Boolean)
    .slice(0, 5)
    .join(', ');
}

function summarise(data, limit = 5) {
  const lines = [];
  for (const [k, v] of Object.entries(data || {})) {
    if (Array.isArray(v)) {
      lines.push(`${label(k)}: ${v.length}`);
      v.slice(0, limit).forEach((it) => lines.push(`  - ${it && typeof it === 'object' ? oneLine(it) : brief(it)}`));
    } else if (v && typeof v === 'object' && !(v instanceof Date)) {
      lines.push(`${label(k)}: ${oneLine(v)}`);
    } else {
      const b = brief(v);
      if (b != null) lines.push(`${label(k)}: ${b}`);
    }
  }
  return lines;
}

async function genericReply({ title, file, fn, query, link }) {
  const data = await load(file, fn, query);
  if (!data) return unavailable(title);
  const lines = summarise(Array.isArray(data) ? { items: data } : data);
  return { reply: `${title}:\n${lines.length ? lines.join('\n') : 'Nothing to show.'}`, links: link ? [link] : [] };
}

async function breakdown(Model, field) {
  const rows = await Model.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }, { $sort: { n: -1 } }]);
  return rows.map((r) => `${label(r._id)}: ${r.n}`);
}

// Counts a waiting queue and shows the 5 newest items
async function queue(title, Model, filter, line, link) {
  const [n, rows] = await Promise.all([
    Model.countDocuments(filter),
    Model.find(filter).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  if (!n) return { reply: `${title}: nothing waiting.`, links: [link] };
  const more = n > rows.length ? `\n...and ${n - rows.length} more` : '';
  return { reply: `${title}: ${n}\n${rows.map((r) => `• ${line(r)}`).join('\n')}${more}`, links: [link] };
}

async function trendsReply(message) {
  const days = /\b30\b/.test(message) ? 30 : 7;
  const d = await callHandler(getTrends, { days });
  if (!d || d.error || !Array.isArray(d.series)) return unavailable('the trends');
  const sum = (k) => d.series.reduce((n, r) => n + num(r[k]), 0);
  const money = can(...MONEY_PERMS) ? `\nPaid orders: ${sum('paidCount')} (${kes(sum('paidAmount'))})` : '';
  return {
    reply: `Last ${d.days} days:\nNew sign-ups: ${sum('signups')}\nNew listings: ${sum('listings')}${money}`,
    links: [LINK.dashboard],
  };
}

async function offersReply() {
  const o = await callHandler(getOffersStats);
  if (!o || o.error) return unavailable('the offers stats');
  const pct = (v) => (v === null || v === undefined ? '-' : `${v}%`);
  return {
    reply: `Offers (last 30 days):\nMade: ${o.made}\nAgreed: ${o.agreed}\nDeclined: ${o.declined}\nPaid: ${o.paid}\nPending: ${o.pending}\nAgreed but unpaid: ${o.unpaid}\nAccept rate: ${pct(o.acceptRate)}\nAverage discount: ${pct(o.avgDiscount)}\nAgreed to paid: ${pct(o.conversion)}`,
    links: [LINK.offers],
  };
}

async function offersLogReply() {
  const d = await load('adminOffers.controller', 'getOffersLog', { status: 'all', page: 1 });
  if (!d) return unavailable('the offers log');
  const c = d.counts || {};
  const head = `Offers log:\nAll: ${num(c.all)}\nPending: ${num(c.pending)}\nAccepted: ${num(c.accepted)}\nDeclined: ${num(c.declined)}\nPaid: ${num(c.paid)}\nExpired: ${num(c.expired)}\nAgreed but never paid: ${num(c.unpaid)}`;
  const rows = (d.offers || []).slice(0, 5);
  if (!rows.length) return { reply: `${head}\n\nNo offers yet.`, links: [LINK.offers] };
  const lines = rows.map(
    (o) => `• ${o.listing ? cut(o.listing.title, 40) : 'Deleted listing'}: ${o.buyerName} offered ${kes(o.amount)} (asking ${kes(o.askingPrice)}), ${label(o.status)}, ${day(o.createdAt)}`
  );
  return { reply: `${head}\n\nLatest offers:\n${lines.join('\n')}`, links: [LINK.offers] };
}

async function offerFlagsReply() {
  const data = await load('adminOffers.controller', 'getOfferFlags');
  if (!data) return unavailable('flagged offers');
  let count = null;
  try {
    const { countOfferFlags } = require('../utils/offerFlags');
    count = countOfferFlags(data);
  } catch (e) {
    count = null;
  }
  if (count === 0) return { reply: 'No offers are flagged right now.', links: [LINK.offers] };
  const lines = summarise(data, 5);
  const head = count == null ? 'Flagged offers:' : `Flagged offers: ${count}`;
  return { reply: `${head}\n${lines.join('\n') || 'Nothing to show.'}`, links: [LINK.offers] };
}

async function usersReply() {
  const [total, banned, waiting] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ isBanned: true }),
    User.countDocuments({ emailVerified: false, isBanned: { $ne: true }, fallbackRejected: { $ne: true } }),
  ]);
  return { reply: `Users:\nTotal: ${total}\nBanned: ${banned}\nWaiting for approval: ${waiting}`, links: [LINK.users] };
}

async function listingsReply() {
  const lines = await breakdown(Listing, 'status');
  return { reply: `Listings by status:\n${lines.join('\n') || 'No listings yet.'}`, links: [LINK.listings] };
}

async function paymentsReply() {
  const [lines, stale, review] = await Promise.all([
    breakdown(Payment, 'status'),
    load('adminPayments.controller', 'getStaleCount', { hours: 24 }),
    Payment.countDocuments({ needsReview: true }),
  ]);
  const out = [`Payments by status:\n${lines.join('\n') || 'No payments yet.'}`];
  if (review) out.push(`${review} payment(s) flagged for review`);
  if (stale && stale.count) out.push(`${stale.count} payment(s) pending for over ${stale.hours} hours (oldest ${day(stale.oldest)})`);
  return { reply: out.join('\n\n'), links: [LINK.payments] };
}

async function heldReply() {
  const d = await load('adminFinance.controller', 'getHeld', { limit: 5 });
  if (!d) return unavailable('held payments');
  if (!d.total) return { reply: 'No payments are being held right now.', links: [LINK.payments] };
  const lines = (d.payments || []).map(
    (p) => `• ${p.listing ? cut(p.listing.title, 40) : 'Deleted listing'}: ${kes(p.amount)}, held ${p.daysHeld} day(s), seller ${p.sellerName}`
  );
  const more = d.total > lines.length ? `\n...and ${d.total - lines.length} more (longest held first)` : '';
  return { reply: `Held payments: ${d.total}\n${lines.join('\n')}${more}`, links: [LINK.payments, LINK.finance] };
}

async function settlementsReply() {
  const d = await load('adminFinance.controller', 'getSettlements', { status: 'due', limit: 5 });
  if (!d) return unavailable('payouts and refunds');
  if (!d.total) return { reply: 'No payouts or refunds are waiting to be sent.', links: [LINK.finance] };
  const lines = (d.settlements || []).map(
    (s) => `• ${s.type === 'refund' ? 'Refund' : 'Payout'} ${kes(s.remaining || s.net)} to ${s.sendTo ? s.sendTo.name : 'unknown'} (since ${day(s.eventAt)})`
  );
  const more = d.total > lines.length ? `\n...and ${d.total - lines.length} more (oldest first)` : '';
  return { reply: `Waiting to be sent: ${d.total}\n${lines.join('\n')}${more}`, links: [LINK.finance] };
}

async function financeReply() {
  const f = await load('adminFinance.controller', 'getOverview');
  if (!f) return unavailable('the finance overview');
  const held = f.held || {};
  const pd = f.payoutsDue || {};
  const pp = f.payoutsPaid || {};
  const rd = f.refundsDue || {};
  const rp = f.refundsPaid || {};
  const fees = f.fees || {};
  const alerts = f.alerts || {};
  const tr = f.transfers || {};

  const lines = [
    `Held: ${num(held.count)} payments, ${kes(held.total)} (fee we would keep ${kes(held.fee)})${num(held.overdue) ? `, ${held.overdue} held over 3 days` : ''}`,
    `Payouts to send: ${num(pd.count)}, ${kes(pd.net)}${num(pd.overdue) ? ` (${pd.overdue} overdue)` : ''}`,
    `Payouts sent: ${num(pp.count)}, ${kes(pp.net)} (last 7 days ${kes(pp.last7)}, last 30 days ${kes(pp.last30)})`,
    `Refunds to send: ${num(rd.count)}, ${kes(rd.total)}${num(rd.overdue) ? ` (${rd.overdue} overdue)` : ''}`,
    `Refunds sent: ${num(rp.count)}, ${kes(rp.total)}`,
    `Fees earned: ${kes(fees.earned)} (last 30 days ${kes(fees.last30)})`,
    `Money that belongs to buyers and sellers: ${kes(f.owedToOthers)}`,
  ];

  const warn = [];
  if (num(alerts.noReceipt)) warn.push(`${alerts.noReceipt} payment(s) with no M-Pesa receipt`);
  if (num(alerts.needsReview)) warn.push(`${alerts.needsReview} payment(s) flagged for review`);
  if (num(alerts.changedAfterPaid)) warn.push(`${alerts.changedAfterPaid} payment(s) changed after being sent`);
  if (num(tr.stuck)) warn.push(`${tr.stuck} transfer(s) stuck sending`);
  if (num(tr.failed)) warn.push(`${tr.failed} transfer(s) failed`);

  let out = `Finance overview:\n${lines.join('\n')}`;
  if (warn.length) out += `\n\nWatch:\n${warn.map((w) => `• ${w}`).join('\n')}`;

  const owed = (f.owedBySeller || []).slice(0, 3);
  if (owed.length) {
    out += `\n\nSellers owed the most:\n${owed.map((o) => `• ${o.name}: ${kes(o.net)} (${o.count} payout(s), oldest ${day(o.oldest)})`).join('\n')}`;
  }
  return { reply: out, links: [LINK.finance] };
}

async function communityReply() {
  const c = await load('adminCommunity.controller', 'getCommunityStats');
  if (!c) return unavailable('the community stats');
  const lines = [
    `Open reports: ${num(c.openReports)}`,
    `New reviews (7 days): ${num(c.newReviews)}`,
    `Listings expiring soon: ${num(c.expiringSoon)}`,
    `Users blocked by 3 or more people: ${num(c.multiBlocked)}`,
    `Active users (7 days): ${num(c.activeUsers)}`,
    `Items sold: ${num(c.itemsSold)} (last 30 days ${num(c.itemsSold30)})`,
    `Blacklisted IMEIs: ${num(c.blockedImeis)}`,
    `Users with push alerts on: ${num(c.pushUsers)} of ${num(c.pushTotal)}`,
  ];
  const saved = (c.mostSaved || []).slice(0, 5);
  let out = `Community:\n${lines.join('\n')}`;
  if (saved.length) out += `\n\nMost saved listings:\n${saved.map((s) => `• ${s.title} (${kes(s.price)}): saved ${s.count} time(s)`).join('\n')}`;
  return { reply: out, links: [LINK.reports, LINK.reviews, LINK.blocks] };
}

async function reviewsReply() {
  const d = await load('adminModeration.controller', 'getReviews', { limit: 5 });
  if (!d) return unavailable('reviews');
  const c = d.counts || {};
  if (!num(c.all)) return { reply: 'There are no reviews yet.', links: [LINK.reviews] };
  const head = `Reviews: ${num(c.all)}\n5 star: ${num(c[5])}, 4 star: ${num(c[4])}, 3 star: ${num(c[3])}, 2 star: ${num(c[2])}, 1 star: ${num(c[1])}`;
  const lines = (d.reviews || []).slice(0, 5).map(
    (r) => `• ${r.rating} star for ${r.sellerName} from ${r.reviewerName}${r.comment ? `: "${cut(r.comment, 60)}"` : ''} (${day(r.createdAt)})`
  );
  return { reply: `${head}\n\nLatest reviews:\n${lines.join('\n')}`, links: [LINK.reviews] };
}

async function blocksReply() {
  const d = await load('adminModeration.controller', 'getBlocks', { view: 'multi', limit: 5 });
  if (!d) return unavailable('blocks');
  const c = d.counts || {};
  const head = `Blocks:\nTotal blocks: ${num(c.recent)}\nUsers who have been blocked: ${num(c.all)}\nBlocked by 3 or more people: ${num(c.multi)}`;
  const items = d.items || [];
  if (!items.length) return { reply: head, links: [LINK.blocks] };
  const lines = items.map(
    (i) => `• ${i.name}${i.isBanned ? ' (banned)' : ''}: blocked by ${i.count} people (${i.blockers.join(', ')}${i.more ? ` and ${i.more} more` : ''})`
  );
  return { reply: `${head}\n\nMost blocked:\n${lines.join('\n')}`, links: [LINK.blocks] };
}

async function requestsReply() {
  const [list, top] = await Promise.all([
    load('adminRequests.controller', 'getRequests', { limit: 1 }),
    load('adminRequests.controller', 'getTopRequested', { days: 30 }),
  ]);
  if (!list && !top) return unavailable('buy requests');
  const out = [];
  if (list && list.counts) {
    const c = list.counts;
    out.push(`Buy requests:\nOpen: ${num(c.open)}\nExpired: ${num(c.expired)}\nFulfilled: ${num(c.fulfilled)}\nClosed: ${num(c.closed)}\nRemoved: ${num(c.removed)}`);
  }
  if (top && Array.isArray(top.items) && top.items.length) {
    const t = top.totals || {};
    out.push(
      `Most requested (last ${top.days} days, ${num(t.requests)} requests, ${num(t.responses)} responses):\n${top.items
        .slice(0, 5)
        .map((i) => `• ${i.title}: ${i.requests} request(s), ${i.unanswered} unanswered, average budget ${kes(i.avgBudget)}`)
        .join('\n')}`
    );
  }
  return { reply: out.join('\n\n') || 'No buy requests yet.', links: [LINK.requests] };
}

async function blacklistReply() {
  const d = await load('adminFraud.controller', 'getBlacklist', { limit: 5 });
  if (!d) return unavailable('the IMEI blacklist');
  if (!d.total) return { reply: 'The IMEI blacklist is empty.', links: [LINK.blacklist] };
  const lines = (d.entries || []).map(
    (e) => `• ${e.imei} (${label(e.source)}, added ${day(e.createdAt)}${e.listingCount ? `, ${e.listingCount} listing(s)` : ''})`
  );
  const more = d.total > lines.length ? `\n...and ${d.total - lines.length} more` : '';
  return { reply: `Blacklisted IMEIs: ${d.total}\nNewest:\n${lines.join('\n')}${more}`, links: [LINK.blacklist] };
}

async function auditReply() {
  const d = await load('adminAudit.controller', 'getAuditLog', { limit: 8 });
  if (!d) return unavailable('the activity log');
  if (!d.total) return { reply: 'No admin activity has been logged yet.', links: [LINK.activity] };
  const lines = (d.entries || []).map((e) => `• ${day(e.createdAt)} ${e.adminName || 'Admin'}: ${cut(e.summary || e.action, 110)}`);
  return { reply: `Recent admin activity (${d.total} entries in total):\n${lines.join('\n')}`, links: [LINK.activity] };
}

async function announcementsReply() {
  const d = await load('adminComms.controller', 'getAnnouncements', { limit: 5 });
  if (!d) return unavailable('announcements');
  if (!d.total) return { reply: `No announcements have been sent yet. A new one would reach ${num(d.audienceCount)} users.`, links: [LINK.broadcast] };
  const lines = (d.announcements || []).map(
    (a) => `• ${day(a.createdAt)} "${a.title}" to ${a.recipientCount} user(s)${a.sentByName ? ` by ${a.sentByName}` : ''}`
  );
  return { reply: `Announcements sent: ${d.total}\nLatest:\n${lines.join('\n')}\n\nA new one would reach ${num(d.audienceCount)} users.`, links: [LINK.broadcast] };
}

async function safeZonesReply() {
  const d = await load('safeZones.controller', 'adminList');
  if (!d) return unavailable('meetup spots');
  const zones = d.zones || [];
  if (!zones.length) return { reply: 'There are no meetup spots yet.', links: [LINK.safeZones] };
  const lines = zones.map((z) => `• ${z.name} (${z.active ? 'shown' : 'hidden'}, ${z.listingCount} listing(s))`);
  return { reply: `Meetup spots: ${zones.length}\n${lines.join('\n')}`, links: [LINK.safeZones] };
}

async function settingsReply() {
  const d = await load('adminOffers.controller', 'getSettings');
  if (!d) return unavailable('the settings');
  return { reply: `Settings:\nOffers expire after ${d.offerHours} hour(s).`, links: [LINK.offers] };
}

async function assistantStatsReply(message) {
  const days = /\b30\b/.test(message) ? 30 : 7;
  const d = await load('adminAssistant.controller', 'getAssistantStats', { days });
  if (!d) return unavailable('the assistant statistics');
  const src = d.bySource || {};
  const lines = [
    `Messages: ${num(d.total)} (visitors ${num(d.visitors)}, logged-in ${num(d.loggedIn)})`,
    `Could not help: ${num(d.unansweredCount)}`,
    `Answered by: AI ${num(src.ai)}, built-in ${num(src.kb)}, fee calculator ${num(src.fee)}, small talk ${num(src.smalltalk)}`,
  ];
  let out = `Assistant stats (last ${days} days):\n${lines.join('\n')}`;
  const topics = (d.topics || []).slice(0, 5);
  if (topics.length) out += `\n\nMost asked topics:\n${topics.map((t) => `• ${t.title}: ${t.count}`).join('\n')}`;
  const un = (d.unanswered || []).slice(0, 5);
  if (un.length) out += `\n\nQuestions I could not help with:\n${un.map((q) => `• "${cut(q.text, 80)}" (asked ${q.count} time(s))`).join('\n')}`;
  return { reply: out, links: [LINK.assistant] };
}

// Checked in order, so more specific questions come first. perms = who may see the answer.
const PAGES = [
  { re: /offers?\b.*\bflag|flagged offers?|suspicious offers?|offer flags?/i, perms: ['offers.view'], run: offerFlagsReply },
  { re: /\bheld\b|holding/i, perms: MONEY_PERMS, run: heldReply },
  { re: /payouts?|settlements?|to send|refunds? (due|owed|pending)|pending refunds?/i, perms: MONEY_PERMS, run: settlementsReply },
  { re: /finance|fees? (earned|overview|summary)|owed to/i, perms: MONEY_PERMS, run: financeReply },
  { re: /(recent|latest|list|show|view|all)\s+offers?|offers? (log|list|history)/i, perms: ['offers.view'], run: offersLogReply },
  { re: /offers?\b.*\b(stats|overview|summary|rate|conversion)|accept(ance)? rate/i, perms: ['offers.view'], run: offersReply },
  { re: /assistant (stats|statistics|usage)|what (do )?(people|students|users) ask|chatbot stats|unanswered questions|could not help/i, perms: ['assistant.stats'], run: assistantStatsReply },
  { re: /\b(trends?|growth|sign.?ups?|new users|new listings)\b/i, perms: ['dashboard.view'], run: trendsReply },
  { re: /how many (users|students)|(users?|students?) (overview|summary|count|total)|total users/i, perms: ['users.manage'], run: usersReply },
  { re: /how many listings|listings? (overview|summary|count|total|breakdown)/i, perms: ['listings.manage'], run: listingsReply },
  {
    re: /flagged|under review|review queue/i,
    perms: ['flagged.manage'],
    run: () => queue('Flagged listings', Listing, { status: 'under_review' }, (r) => `${r.title} (${kes(r.price)})`, LINK.flagged),
  },
  {
    re: /verification|waiting for approval|pending (accounts|verifications?)/i,
    perms: ['verification.manage'],
    run: () =>
      queue(
        'Accounts waiting for an ID check',
        User,
        { verificationPath: 'fallback', fallbackApproved: false, fallbackRejected: { $ne: true } },
        (r) => r.fullName || 'Unnamed user',
        LINK.verification
      ),
  },
  {
    re: /\breports\b/i,
    perms: ['reports.manage'],
    run: () =>
      queue(
        'Open reports',
        Report,
        { status: 'pending' },
        (r) => `${label(r.reason || 'other')}${r.details ? `: ${cut(r.details, 50)}` : ''}`,
        LINK.reports
      ),
  },
  {
    re: /\b(complaints?|disputes?)\b/i,
    perms: ['complaints.manage'],
    run: () =>
      queue(
        'Complaints waiting for you',
        Dispute,
        { $or: [{ status: 'open' }, { status: 'in_progress', lastMessageFrom: 'student' }] },
        (r) => `${r.ref || ''} ${r.subject || ''} (${r.priority || 'normal'})`.trim(),
        LINK.disputes
      ),
  },
  { re: /payments? (overview|summary|status|breakdown)|stale|stuck payments?/i, perms: MONEY_PERMS, run: paymentsReply },
  { re: /community/i, perms: ['community.view'], run: communityReply },
  { re: /\breviews?\b/i, perms: ['reviews.manage'], run: reviewsReply },
  { re: /\bblocks?\b|blocked users?/i, perms: ['blocks.view'], run: blocksReply },
  { re: /buy requests?|top requested|most requested/i, perms: ['requests.manage'], run: requestsReply },
  { re: /blacklist/i, perms: ['blacklist.manage'], run: blacklistReply },
  { re: /(list|show|view|what|which|all).*(safe zones?|meetup spots?)/i, perms: ['safezones.manage'], run: safeZonesReply },
  { re: /(recent|latest|sent|list|show|view).*announcements?|announcements? (history|sent)/i, perms: ['broadcast.manage'], run: announcementsReply },
  { re: /audit|activity log|recent admin actions/i, perms: ['audit.view'], run: auditReply },
  { re: /offer expiry|admin settings|\bsettings\b/i, perms: ['settings.manage'], run: settingsReply },
];

// ---------- 5. Admin roles: what they are and what each one can do ----------
// The answers are built from the permission map in adminPermissions.js, so they can never
// disagree with what the server actually allows.
const bullets = (list) => list.map((x) => `• ${x}`).join('\n');

function roleDetail(role) {
  const d = describeRole(role);
  const parts = [`${d.label} role`, d.description];
  if (d.can.length) parts.push('', 'What this role does:', bullets(d.can));
  if (d.cannot.length) parts.push('', 'What it cannot do:', bullets(d.cannot));
  parts.push('', `Pages it can open: ${d.pages.join(', ') || 'none'}.`);
  return parts.join('\n');
}

function roleListReply() {
  const lines = ROLES.map((r) => {
    const d = describeRole(r);
    return `• ${d.label}: ${d.description}`;
  });
  const me = describeRole((currentUser() || {}).adminRole);
  return {
    reply: `There are ${ROLES.length} admin roles:\n${lines.join('\n')}\n\nEach admin has exactly one role. Your role is ${
      me ? me.label : 'not set'
    }. Ask me "what can a moderator do" (or finance, support, owner) to see the details of any role.`,
    links: can('admins.manage') ? [LINK.admins] : [],
  };
}

function myRoleReply() {
  const me = describeRole((currentUser() || {}).adminRole);
  if (!me) return { reply: 'Your admin role is not set. Ask the owner to assign you one.' };
  const parts = [`Your role is ${me.label}.`, me.description];
  if (me.can.length) parts.push('', 'What you can do:', bullets(me.can));
  if (me.cannot.length) parts.push('', 'What you cannot do:', bullets(me.cannot));
  parts.push('', `Pages you can open: ${me.pages.join(', ') || 'none'}.`, '', 'If you need something outside your role, ask the owner.');
  return { reply: parts.join('\n') };
}

function aboutRolesReply(message) {
  const found = (message.match(/\b(owner|moderator|finance|support)s?\b/gi) || []).map((w) =>
    w.toLowerCase().replace(/s$/, '')
  );
  const mentioned = [...new Set(found)].filter((r) => ROLES.includes(r));
  if (!mentioned.length) return roleListReply();
  return {
    reply: mentioned.map(roleDetail).join('\n\n'),
    links: can('admins.manage') ? [LINK.admins] : [],
  };
}

function assignHelpReply() {
  if (!can('admins.manage')) {
    return { reply: 'Only the owner can add, change or remove admins. Ask the owner if someone needs a role.' };
  }
  return {
    reply: [
      'To manage admins, open Admins from the admin menu.',
      '1. To add one: type the email of an existing, approved user, pick a role, give a reason and confirm.',
      '2. To change a role: use the dropdown on their row, then give a reason.',
      '3. To remove access: press Revoke and give a reason. It takes effect on their very next action.',
      '',
      'You cannot change your own role, and no owner can change or remove another owner. Making someone a second owner needs an extra "I understand" tick.',
    ].join('\n'),
    links: [LINK.admins],
  };
}

async function adminsListReply() {
  if (!can('admins.manage')) return NO_ACCESS;
  const admins = await User.find({ role: 'admin' }).select('fullName adminRole').sort({ createdAt: 1 }).limit(30).lean();
  if (!admins.length) return { reply: 'There are no admins yet.' };
  const lines = admins.map((a) => {
    const d = describeRole(a.adminRole);
    return `• ${a.fullName}: ${d ? d.label : 'no role'}`;
  });
  return { reply: `Admins (${admins.length}):\n${lines.join('\n')}`, links: [LINK.admins] };
}

const NOT_PAGE = '(?!\\s+(?:page|tab|overview|summary|numbers|section|card|queue))';
const MY_ROLE_RE = /\b(my role|my permissions?|my access|what (is|are) my (role|permissions?|access)|what can i (do|access|see|open)|what am i (allowed|able|permitted)|what (pages|actions|things) can i|what can'?t i|what can not i|what am i not allowed)\b/i;
const ASSIGN_RE = /\b(how|where|who)\b[^.?!]{0,40}\b(add|assign|make|create|give|remove|revoke|change|promote|demote)\b[^.?!]{0,40}\b(admins?|roles?|moderators?|finance admin|support admin|owners?)\b/i;
const ADMINS_LIST_RE = /\b(who (are|is) (the |my |all )?admins?|list (of )?(the )?admins?|how many admins|show (me )?(the )?admins|admins list|who has admin access)\b/i;
const ABOUT_ROLE_RE = new RegExp(
  `\\b(owner|moderator|finance|support)s?${NOT_PAGE}\\b[^.?!]{0,40}\\b(role|can do|do|does|allowed|permissions?|access|responsib\\w*|duties|activities|tasks|manage)\\b` +
    `|\\b(role|permissions?|duties|responsib\\w*|activities|tasks)\\b[^.?!]{0,25}\\b(of|for)\\s+(?:a |an |the )?(owner|moderator|finance|support)\\b` +
    `|\\bdifference between\\b[^.?!]{0,80}\\b(owner|moderator|finance|support)\\b` +
    `|\\bwhat (?:does|do|can|is)\\s+(?:a |an |the )?(owner|moderator|finance|support)\\b${NOT_PAGE}`,
  'i'
);
const ROLE_LIST_RE = /\b(what|which|list|show|tell me|available|types?|kinds?|how many)\b[^.?!]{0,40}\broles?\b|\broles? (are there|available|types?|list|options)\b|\badmin roles?\b/i;

async function rolesRouter(message) {
  if (MY_ROLE_RE.test(message)) return myRoleReply();
  if (ASSIGN_RE.test(message)) return assignHelpReply();
  if (ADMINS_LIST_RE.test(message)) return adminsListReply();
  if (ABOUT_ROLE_RE.test(message)) return aboutRolesReply(message);
  if (ROLE_LIST_RE.test(message)) return roleListReply();
  return null;
}

// ---------- Router: returns null when the message is not a data question ----------
const ID_RE = /\b[a-f0-9]{24}\b/i;
const REF_RE = /\bD-[A-Z0-9]{5}\b/i;
const ATTENTION_RE = /(need|needs|require|requires)\s+(my\s+)?attention|what('s| is)?\s+(pending|waiting|new|urgent)|anything\s+(pending|waiting|urgent)|admin summary|today'?s?\s+summary|status report|\bto.?do\b/i;
const MONEY_RE = /money\s+(overview|summary|total)|(payments?|revenue|finance)\s+(overview|summary|totals?)|how much.*(held|released|made|earned)/i;
// Drafting and how-to questions go to the AI, not the database
const NOT_DATA_RE = /^\s*(draft|write|compose|how (do|can|to|should)|explain|what is|what are the steps)\b|checklist|template/i;

// user = the admin asking (req.user). Every topic checks that admin's permission before any data is read.
async function handleAdminData(message, user) {
  if (!user || user.role !== 'admin') return null;
  return asker.run({ user }, async () => {
    try {
      const id = message.match(ID_RE);
      if (id) return await lookupReply(id[0]);
      const ref = message.match(REF_RE);
      if (ref) return await lookupRef(ref[0]);
      const roleAnswer = await rolesRouter(message);
      if (roleAnswer) return roleAnswer;
      if (ATTENTION_RE.test(message)) return await attentionReply();
      if (MONEY_RE.test(message)) return await moneyReply();
      if (NOT_DATA_RE.test(message)) return null;
      for (const p of PAGES) {
        if (p.re.test(message)) return can(...p.perms) ? await p.run(message) : NO_ACCESS;
      }
    } catch (err) {
      console.error('Admin tool error:', err.message);
      return { reply: 'I could not load that right now. Please try again in a moment.' };
    }
    return null;
  });
}

module.exports = { handleAdminData };