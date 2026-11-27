// Live data tools for admin mode. Read-only. Results come straight from the database
// and are NOT sent to the AI.
const Listing = require('../models/Listing');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Dispute = require('../models/Dispute');
const Report = require('../models/Report');
const { getNeedsAttention, getMoneyOverview } = require('../controllers/adminStats.controller');

const EAT_MS = 3 * 60 * 60 * 1000;

// Runs an Express handler and captures what it would have sent back
function callHandler(handler) {
  return new Promise((resolve) => {
    const res = { status() { return res; }, json: (data) => resolve(data) };
    Promise.resolve(handler({ query: {} }, res)).catch(() => resolve(null));
  });
}

function kes(n) {
  return `KES ${Math.round(Number(n) || 0).toLocaleString('en-KE')}`;
}

// ---------- 1. What needs attention ----------
const ATTENTION_ITEMS = [
  ['pendingListings', '/admin/flagged', 'Flagged queue', 'listings waiting for review'],
  ['openReports', '/admin/reports', 'Reports', 'open reports'],
  ['openDisputes', '/admin/disputes', 'Complaints', 'complaints waiting for you'],
  ['heldOverThreeDays', '/admin/payments', 'Payments', 'payments held for over 3 days'],
  ['stuckPending', '/admin/payments', 'Payments', 'payments pending for over 30 minutes'],
  ['reviewPayments', '/admin/payments', 'Payments', 'payments flagged for review'],
  ['offerFlags', '/admin/offers', 'Offers', 'flagged offers'],
];

async function attentionReply() {
  const d = await callHandler(getNeedsAttention);
  if (!d || d.error) return { reply: 'I could not load the dashboard numbers right now. Please try again in a moment.' };

  const lines = [];
  const links = [];
  const addLink = (label, to) => {
    if (!links.some((l) => l.to === to)) links.push({ label, to });
  };

  // Every new account waits for manual approval (email codes are off)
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
    const idCount = d.pendingVerifications || 0;
    lines.push(`• ${waiting} account(s) waiting for approval${idCount > 0 ? ` (${idCount} need an ID photo check)` : ''}`);
    addLink('Users', '/admin/users');
    if (idCount > 0) addLink('Verification queue', '/admin/verification');
  }

  for (const [key, to, label, text] of ATTENTION_ITEMS) {
    const n = d[key] || 0;
    if (n > 0) {
      lines.push(`• ${n} ${text}`);
      addLink(label, to);
    }
  }
  if (lines.length === 0) {
    return { reply: 'Nothing needs your attention right now. All queues are clear.' };
  }
  const held = d.heldTotal ? `\n\n${d.heldTotal} payment(s) are currently held in total.` : '';
  return { reply: `Here is what needs your attention:\n${lines.join('\n')}${held}`, links };
}

// ---------- 2. Money overview ----------
async function moneyReply() {
  const m = await callHandler(getMoneyOverview);
  if (!m || m.error) return { reply: 'I could not load the money overview right now. Please try again in a moment.' };
  const row = (s) => m[s] || { count: 0, total: 0, last7: 0, last30: 0 };
  const lines = [
    `Held: ${row('held').count} payments, ${kes(row('held').total)}`,
    `Released: ${row('released').count} payments, ${kes(row('released').total)} (last 7 days ${kes(row('released').last7)}, last 30 days ${kes(row('released').last30)})`,
    `Pending: ${row('pending').count} payments, ${kes(row('pending').total)}`,
    `Refunded: ${row('refunded').count} payments, ${kes(row('refunded').total)}`,
    `Failed: ${row('failed').count} payments`,
  ];
  return { reply: `Money overview:\n${lines.join('\n')}`, links: [{ label: 'Finance', to: '/admin/finance' }] };
}

// ---------- 3. ID lookup (read-only) ----------
// field entry: [key, label] or [key, label, 'money']
function show(doc, fields) {
  const lines = [];
  for (const [key, label, kind] of fields) {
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
    lines.push(`${label}: ${v}`);
  }
  return lines;
}

// Only fields in these lists are ever shown. A field that is missing from a record is skipped.
const LOOKUPS = [
  {
    kind: 'User', model: User, link: { label: 'Users', to: '/admin/users' },
    fields: [['fullName', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['role', 'Role'],
      ['emailVerified', 'Approved'], ['isBanned', 'Banned'], ['verificationPath', 'Verification path'],
      ['fallbackApproved', 'ID approved'], ['fallbackRejected', 'ID rejected'], ['trustScore', 'Trust score'],
      ['completedSales', 'Completed sales'], ['reportCount', 'Reports against'], ['createdAt', 'Joined']],
  },
  {
    kind: 'Listing', model: Listing, link: { label: 'All listings', to: '/admin/listings' },
    fields: [['title', 'Title'], ['price', 'Price', 'money'], ['category', 'Category'], ['status', 'Status'],
      ['imeiStatus', 'IMEI status'], ['reportCount', 'Reports'], ['meetupSafeZone', 'Meetup spot'],
      ['seller', 'Seller ID'], ['createdAt', 'Posted']],
  },
  {
    kind: 'Payment', model: Payment, link: { label: 'Payments', to: '/admin/payments' },
    fields: [['status', 'Status'], ['amount', 'Amount paid', 'money'], ['askingPrice', 'Asking price', 'money'],
      ['mpesaReceipt', 'M-Pesa receipt'], ['needsReview', 'Needs review'], ['reviewNote', 'Review note'],
      ['resultDesc', 'M-Pesa message'], ['listing', 'Listing ID'], ['buyer', 'Buyer ID'],
      ['createdAt', 'Created'], ['updatedAt', 'Last update']],
  },
  {
    kind: 'Complaint', model: Dispute, link: { label: 'Complaints', to: '/admin/disputes' },
    fields: [['ref', 'Reference'], ['subject', 'Subject'], ['source', 'Source'], ['status', 'Status'],
      ['priority', 'Priority'], ['lastMessageFrom', 'Last message from'], ['resolution', 'Resolution'],
      ['createdAt', 'Opened'], ['updatedAt', 'Last update']],
  },
  {
    kind: 'Report', model: Report, link: { label: 'Reports', to: '/admin/reports' },
    fields: [['reason', 'Reason'], ['status', 'Status'], ['details', 'Details'], ['listing', 'Listing ID'],
      ['reportedBy', 'Reported by (user ID)'], ['createdAt', 'Reported']],
  },
];

function formatLookup(l, doc, label) {
  const lines = show(doc, l.fields);
  return {
    reply: `${l.kind} ${label}\n${lines.length ? lines.join('\n') : 'No readable fields found.'}\n\n(Read-only summary. Open the page below to take action.)`,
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
    if (doc) return formatLookup(l, doc, id);
  }
  return { reply: `I could not find anything with the ID ${id}. Check that you copied all 24 characters.` };
}

// Complaint reference codes like D-7K3QX
async function lookupRef(code) {
  const l = LOOKUPS.find((x) => x.kind === 'Complaint');
  const doc = await Dispute.findOne({ ref: code.toUpperCase() }).lean();
  if (!doc) return { reply: `I could not find a complaint with the reference ${code.toUpperCase()}.` };
  return formatLookup(l, doc, code.toUpperCase());
}

// ---------- Router: returns null when the message is not a data question ----------
const ID_RE = /\b[a-f0-9]{24}\b/i;
const REF_RE = /\bD-[A-Z0-9]{5}\b/i;
const ATTENTION_RE = /(need|needs|require|requires)\s+(my\s+)?attention|what('s| is)?\s+(pending|waiting|new|urgent)|anything\s+(pending|waiting|urgent)|admin summary|today'?s?\s+summary|status report|\bto.?do\b/i;
const MONEY_RE = /money\s+(overview|summary|total)|(payments?|revenue|finance)\s+(overview|summary|totals?)|how much.*(held|released|made|earned)/i;

async function handleAdminData(message) {
  try {
    const id = message.match(ID_RE);
    if (id) return await lookupReply(id[0]);
    const ref = message.match(REF_RE);
    if (ref) return await lookupRef(ref[0]);
    if (ATTENTION_RE.test(message)) return await attentionReply();
    if (MONEY_RE.test(message)) return await moneyReply();
  } catch (err) {
    console.error('Admin tool error:', err.message);
    return { reply: 'I could not load that right now. Please try again in a moment.' };
  }
  return null;
}

module.exports = { handleAdminData };