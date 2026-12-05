const Listing = require('../models/Listing');
const User = require('../models/User');
const BlacklistIMEI = require('../models/BlacklistIMEI');
const Report = require('../models/Report');
const Message = require('../models/Message');
const Payment = require('../models/Payment');
const Offer = require('../models/Offer');
const Block = require('../models/Block');
const Review = require('../models/Review');
const Favorite = require('../models/Favorite');
const { refreshSellerRating } = require('../utils/ratings');
const AuditLog = require('../models/AuditLog');
const PasswordResetToken = require('../models/PasswordResetToken');
const { calculateTrustScore } = require('../utils/trustScore');
const { normalizeKenyanPhone } = require('../utils/phone');
const { notify } = require('../utils/notify');
const { hasPermission } = require('../utils/adminPermissions');


const PAYMENT_STATUSES = ['pending', 'held', 'released', 'failed', 'refunded'];
const LISTING_STATUSES = ['active', 'under_review', 'removed', 'sold', 'expired'];

const USER_LIST_FIELDS =
  'fullName email studentRegNo phone location profilePicture role isBanned emailVerified ' +
  'phoneVerified verificationPath fallbackApproved fallbackRejected trustScore completedSales ' +
  'reportCount ratingAverage ratingCount createdAt';

// ---------- helpers ----------

const isId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
// Accounts waiting for approval that can be approved in bulk.
// Accounts that still need an ID photo check are left for the Verification queue.
const WAITING_FILTER = {
  emailVerified: false,
  isBanned: { $ne: true },
  fallbackRejected: { $ne: true },
  role: { $ne: 'admin' },
  $nor: [{ verificationPath: 'fallback', fallbackApproved: { $ne: true } }],
};
const MAX_BULK_APPROVE = 500;

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pageParams(query, defaultLimit = 20) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
}

function bodyReason(req) {
  return String(req.body?.reason || '').trim().slice(0, 300);
}

async function logAction(req, action, { targetType, targetId, summary, reason, meta } = {}) {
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

const LOG_FAILED_MESSAGE = 'Could not record this in the activity log, so nothing was saved. Please try again.';

// Writes the activity log entry and THROWS if it cannot be saved. Called BEFORE the action.
function logActionStrict(req, action, { targetType, targetId, summary, reason, meta } = {}) {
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

// After a status change succeeds, adds what the listing ended up as to the log entry
async function finishPaymentLog(entry, listing) {
  try {
    await AuditLog.updateOne(
      { _id: entry._id },
      { $set: { 'meta.listingStatusAfter': listing ? listing.status : null } }
    );
  } catch (err) {
    console.error('Audit log update failed:', err.message);
  }
}

// For actions that run in several steps: says the action may be only partly done
// Logs first, then runs the change. If the log can't be saved it sends the 503 itself and returns null.
async function logThen(req, res, action, info, work) {
  let entry;
  try {
    entry = await logActionStrict(req, action, info);
  } catch (err) {
    console.error('Audit log failed, nothing changed:', err.message);
    res.status(503).json({ error: LOG_FAILED_MESSAGE });
    return null;
  }
  try {
    const result = await work();
    return { entry, result };
  } catch (err) {
    await markLogFailed(entry, 'error');
    throw err;
  }
}

// The old best-effort log call is switched off where the strict one now runs
async function noLog() {}

async function markLogIncomplete(entry, why) {
  try {
    await AuditLog.updateOne(
      { _id: entry._id },
      { $set: { summary: `INCOMPLETE (${why}): ${entry.summary}`, 'meta.failed': true } }
    );
  } catch (err) {
    console.error('Could not mark the audit entry as incomplete:', err.message);
  }
}

const PAYMENT_POPULATE = [
  {
    path: 'listing',
    select: 'title price status seller',
    populate: { path: 'seller', select: 'fullName email phone' },
  },
  { path: 'buyer', select: 'fullName email phone' },
  { path: 'offer', select: 'amount askingPrice status proposedBy' },
];

function stuckFilter() {
  return {
    $or: [
      { status: 'pending', createdAt: { $lt: new Date(Date.now() - 10 * 60 * 1000) } },
      { status: 'held', updatedAt: { $lt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) } },
    ],
  };
}
function shapePayment(p) {
  const listing = p.listing && typeof p.listing.title === 'string' ? p.listing : null;
  const buyer = p.buyer && p.buyer.fullName ? p.buyer : null;
  const seller = listing && listing.seller && listing.seller.fullName ? listing.seller : null;
  const offer = p.offer && p.offer.amount != null ? p.offer : null;
  const person = (u) =>
    u ? { _id: u._id, fullName: u.fullName, email: u.email, phone: u.phone || '' } : null;
  const amount = p.amount != null ? p.amount : listing ? listing.price : null;
  const asking =
    p.askingPrice != null ? p.askingPrice : offer ? offer.askingPrice : listing ? listing.price : null;
  return {
    _id: p._id,
    checkoutRequestId: p.checkoutRequestId,
    status: p.status,
    amount,
    askingPrice: asking,
    discount: asking != null && amount != null ? asking - amount : null,
    offer: offer ? { _id: offer._id, status: offer.status } : null,
    needsReview: !!p.needsReview,
    reviewNote: p.reviewNote || '',
    phone: p.phone || '',
    mpesaReceipt: p.mpesaReceipt || '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    listing: listing
      ? { _id: listing._id, title: listing.title, status: listing.status, price: listing.price }
      : null,
    buyer: person(buyer),
    seller: person(seller),
  };
}

async function loadPaymentForAdmin(id) {
  const p = await Payment.findById(id).populate(PAYMENT_POPULATE).lean();
  return p ? shapePayment(p) : null;
}

// ---------- overview ----------

async function getOverview(req, res) {
  try {
    // Only counts what the asking admin's role is allowed to see
    const can = (...perms) => perms.some((p) => hasPermission(req.user, p));
    const zero = () => Promise.resolve(0);
    const [activeListings, pendingReviews, openReports, signupsToday] = await Promise.all([
      can('listings.manage') ? Listing.countDocuments({ status: 'active' }) : zero(),
      can('flagged.manage') ? Listing.countDocuments({ status: 'under_review' }) : zero(),
      can('reports.manage') ? Report.countDocuments({ status: 'pending' }) : zero(),
      can('users.manage')
        ? User.countDocuments({ createdAt: { $gte: new Date().setHours(0, 0, 0, 0) } })
        : zero(),
    ]);
    res.json({ activeListings, pendingReviews, openReports, signupsToday });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
// ---------- users ----------

async function getUsers(req, res) {
  try {
    const { search = '', filter = 'all' } = req.query;
    const { page, limit, skip } = pageParams(req.query);

    const query = {};
    if (filter === 'unverified') query.emailVerified = false;
    else if (filter === 'banned') query.isBanned = true;
    else if (filter === 'admins') query.role = 'admin';

    const term = String(search).trim().slice(0, 60);
    if (term) {
      const rx = new RegExp(escapeRegex(term), 'i');
      query.$or = [{ fullName: rx }, { email: rx }, { studentRegNo: rx }, { phone: rx }];
      const normalized = normalizeKenyanPhone(term);
      if (normalized) query.$or.push({ phone: normalized });
    }

    const [users, total, waiting] = await Promise.all([
      User.find(query).select(USER_LIST_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(query),
      User.countDocuments(WAITING_FILTER),
    ]);

    const ids = users.map((u) => u._id);
    const counts = ids.length
      ? await Listing.aggregate([
          { $match: { seller: { $in: ids } } },
          { $group: { _id: '$seller', count: { $sum: 1 } } },
        ])
      : [];
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    const blockRows = ids.length
      ? await Block.aggregate([
          { $match: { blocked: { $in: ids } } },
          { $group: { _id: '$blocked', count: { $sum: 1 } } },
        ])
      : [];
    const blockMap = new Map(blockRows.map((b) => [b._id.toString(), b.count]));

    res.json({
      users: users.map((u) => ({
        ...u,
        listingCount: countMap.get(u._id.toString()) || 0,
        blockedCount: blockMap.get(u._id.toString()) || 0,
      })),
      total,
      waiting,
      page,
      pages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getUserById(req, res) {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'Invalid user id' });
    const user = await User.findById(req.params.id).select('-password').lean();
    if (!user) return res.status(404).json({ error: 'User not found' });

    const [listings, payments] = await Promise.all([
      Listing.find({ seller: user._id })
        .select('title price status category createdAt reportCount')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Payment.find({ buyer: user._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate(PAYMENT_POPULATE)
        .lean(),
    ]);

    res.json({
      user,
      listings,
      payments: hasPermission(req.user, 'payments.view') ? payments.map(shapePayment) : [],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function setUserBan(req, res) {
  try {
    const { id } = req.params;
    const banned = req.body?.banned === true;
    const reason = bodyReason(req);

    if (!isId(id)) return res.status(400).json({ error: 'Invalid user id' });
    if (id === req.user._id.toString()) {
      return res.status(400).json({ error: "You can't ban yourself" });
    }
    if (banned && reason.length < 3) {
      return res.status(400).json({ error: 'Please give a reason for the ban' });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') {
      return res.status(403).json({ error: "Admins can't be banned" });
    }
    if (user.isBanned === banned) {
      return res.json({ ok: true, isBanned: banned, hiddenListings: 0, keptListings: 0 });
    }

    // Record it in the activity log FIRST. If that fails, nothing is changed.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, banned ? 'user.ban' : 'user.unban', {
        targetType: 'user',
        targetId: user._id,
        summary: `${banned ? 'Banned' : 'Unbanned'} ${user.fullName} (${user.email})`,
        reason,
      });
    } catch (err) {
      console.error('Audit log failed, ban not changed:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    try {
      await User.updateOne({ _id: user._id }, { isBanned: banned });
    } catch (err) {
      await markLogFailed(logEntry, 'error');
      throw err;
    }

    let hidden = 0;
    let kept = 0;
    if (banned) {
      try {
        const listings = await Listing.find({
          seller: user._id,
          status: { $in: ['active', 'under_review'] },
        })
          .select('_id')
          .lean();
        const listingIds = listings.map((l) => l._id);
        if (listingIds.length) {
          const heldRows = await Payment.find({ listing: { $in: listingIds }, status: 'held' })
            .select('listing')
            .lean();
          const heldSet = new Set(heldRows.map((p) => p.listing.toString()));
          const toHide = listingIds.filter((lid) => !heldSet.has(lid.toString()));
          kept = listingIds.length - toHide.length;
          if (toHide.length) {
            await Listing.updateMany({ _id: { $in: toHide } }, { status: 'removed' });
            hidden = toHide.length;
          }
        }
      } catch (err) {
        // The user is banned, but hiding their listings did not finish
        await markLogIncomplete(logEntry, 'user banned, listings not all hidden');
        throw err;
      }
    }

    try {
      await AuditLog.updateOne(
        { _id: logEntry._id },
        { $set: { 'meta.hiddenListings': hidden, 'meta.keptListings': kept } }
      );
    } catch (err) {
      console.error('Audit log update failed:', err.message);
    }

    res.json({ ok: true, isBanned: banned, hiddenListings: hidden, keptListings: kept });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
// PATCH /api/admin/users/:id/verify - marks the email as verified manually
async function verifyUserEmail(req, res) {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ error: 'Invalid user id' });
    const user = await User.findById(id).select('fullName email emailVerified');
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.emailVerified) return res.json({ ok: true, alreadyVerified: true });

    const done = await logThen(
      req,
      res,
      'user.verify',
      {
        targetType: 'user',
        targetId: user._id,
        summary: `Marked ${user.fullName} (${user.email}) as email verified`,
        reason: bodyReason(req),
      },
      () => User.updateOne({ _id: user._id }, { emailVerified: true })
    );
    if (!done) return;
    await noLog(req, 'user.verify', {
      targetType: 'user',
      targetId: user._id,
      summary: `Marked ${user.fullName} (${user.email}) as email verified`,
      reason: bodyReason(req),
    });

    await notify({
      userId: user._id,
      actorId: req.user._id,
      type: 'verification_approved',
      title: "You're verified",
      body: 'Your account is approved — you can now log in.',
      link: '/profile',
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
// POST /api/admin/users/verify-all - approves every waiting account (except ones needing an ID photo check)
async function verifyAllWaiting(req, res) {
  try {
    const users = await User.find(WAITING_FILTER).select('_id').limit(MAX_BULK_APPROVE).lean();
    const skipped = await User.countDocuments({
      emailVerified: false,
      isBanned: { $ne: true },
      fallbackRejected: { $ne: true },
      role: { $ne: 'admin' },
      verificationPath: 'fallback',
      fallbackApproved: { $ne: true },
    });
    if (!users.length) return res.json({ ok: true, approved: 0, skipped });

    const ids = users.map((u) => u._id);
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'user.verify_all', {
        targetType: 'user',
        summary: `Approving up to ${ids.length} waiting account${ids.length === 1 ? '' : 's'} at once`,
        meta: { expected: ids.length, skippedNeedingIdCheck: skipped },
      });
    } catch (err) {
      console.error('Audit log failed, accounts not approved:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    let approved = 0;
    try {
      const result = await User.updateMany({ _id: { $in: ids }, ...WAITING_FILTER }, { emailVerified: true });
      approved = result.modifiedCount || 0;
    } catch (err) {
      await markLogFailed(logEntry, 'error');
      throw err;
    }

    try {
      await AuditLog.updateOne(
        { _id: logEntry._id },
        {
          $set: {
            summary: `Approved ${approved} waiting account${approved === 1 ? '' : 's'} at once`,
            'meta.approved': approved,
          },
        }
      );
    } catch (err) {
      console.error('Audit log update failed:', err.message);
    }

    // Tell each user they can log in, a few at a time
    for (let i = 0; i < ids.length; i += 20) {
      await Promise.all(
        ids.slice(i, i + 20).map((userId) =>
          notify({
            userId,
            actorId: req.user._id,
            type: 'verification_approved',
            title: "You're verified",
            body: 'Your account is approved — you can now log in.',
            link: '/profile',
          }).catch(() => {})
        )
      );
    }

    res.json({ ok: true, approved, skipped });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function deleteUser(req, res) {
  try {
    const { id } = req.params;
    const reason = bodyReason(req);

    if (!isId(id)) return res.status(400).json({ error: 'Invalid user id' });
    if (id === req.user._id.toString()) {
      return res.status(400).json({ error: "You can't delete yourself" });
    }
    if (reason.length < 3) {
      return res.status(400).json({ error: 'Please give a reason for the deletion' });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') {
      return res.status(403).json({ error: "Admins can't be deleted" });
    }

    const listings = await Listing.find({ seller: user._id }).select('_id').lean();
    const listingIds = listings.map((l) => l._id);

    const hasPayments = await Payment.exists({
      $or: [{ buyer: user._id }, { listing: { $in: listingIds } }],
    });
    if (hasPayments) {
      return res.status(409).json({
        error: 'This user has payment history, which must be kept. Ban them instead of deleting.',
      });
    }

    // Record it in the activity log FIRST. If that fails, nothing is deleted.
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'user.delete', {
        targetType: 'user',
        targetId: id,
        summary: `Deleted ${user.fullName} (${user.email})`,
        reason,
        meta: { listingsDeleted: listingIds.length },
      });
    } catch (err) {
      console.error('Audit log failed, user not deleted:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    try {
      const reviewedSellers = await Review.distinct('seller', { reviewer: user._id });

      await Promise.all([
        Message.deleteMany({
          $or: [{ sender: user._id }, { receiver: user._id }, { listing: { $in: listingIds } }],
        }),
        Report.deleteMany({
          $or: [{ reportedBy: user._id }, { listing: { $in: listingIds } }],
        }),
        Offer.deleteMany({
          $or: [{ buyer: user._id }, { seller: user._id }, { listing: { $in: listingIds } }],
        }),
        Review.deleteMany({ $or: [{ seller: user._id }, { reviewer: user._id }] }),
        Favorite.deleteMany({ $or: [{ user: user._id }, { listing: { $in: listingIds } }] }),
        Block.deleteMany({ $or: [{ blocker: user._id }, { blocked: user._id }] }),
        Listing.deleteMany({ seller: user._id }),
        PasswordResetToken.deleteMany({ email: user.email }),
      ]);
      await user.deleteOne();
      for (const sid of reviewedSellers) await refreshSellerRating(sid);
    } catch (err) {
      // Several steps ran, so part of this person's data may already be gone
      await markLogIncomplete(logEntry, 'delete did not finish, check this user');
      throw err;
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- listings ----------

async function getFlaggedListings(req, res) {
  try {
    const listings = await Listing.find({ status: 'under_review' })
      .sort({ createdAt: -1 })
      .populate('seller', 'fullName trustScore');
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getAllListings(req, res) {
  try {
    const { status = 'all', category = 'all', search = '' } = req.query;
    const { page, limit, skip } = pageParams(req.query);

    const and = [];
    if (status === 'sold_elsewhere') {
      and.push({ status: 'unavailable', unavailableReason: 'sold_elsewhere' });
    } else if (status === 'unavailable') {
      and.push({ status: 'unavailable', unavailableReason: { $ne: 'sold_elsewhere' } });
    } else if (status === 'expiring') {
      const cut = new Date(Date.now() - 53 * 24 * 60 * 60 * 1000);
      and.push({ status: 'active' }, { $or: [{ renewedAt: { $lt: cut } }, { renewedAt: null, createdAt: { $lt: cut } }] });
    } else if (LISTING_STATUSES.includes(status)) {
      and.push({ status });
    }
    if (['phone', 'general'].includes(category)) and.push({ category });

    const term = String(search).trim().slice(0, 60);
    if (term) {
      const rx = new RegExp(escapeRegex(term), 'i');
      const sellers = await User.find({ $or: [{ fullName: rx }, { email: rx }] })
        .select('_id')
        .limit(50)
        .lean();
      const or = [{ title: rx }, { imei: rx }];
      if (sellers.length) or.push({ seller: { $in: sellers.map((s) => s._id) } });
      and.push({ $or: or });
    }
    const query = and.length ? { $and: and } : {};

    const [listings, total] = await Promise.all([
      Listing.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('seller', 'fullName email phone isBanned')
        .lean(),
      Listing.countDocuments(query),
    ]);

    res.json({ listings, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/admin/listings/:id/approve
async function approveListing(req, res) {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'Invalid listing id' });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });

    if (listing.status === 'sold') {
      return res.status(400).json({
        error: "Sold listings can't be approved again. Change the payment status instead.",
      });
    }
    const seller = await User.findById(listing.seller).select('isBanned');
    if (seller && seller.isBanned) {
      return res.status(400).json({ error: 'The seller is banned. Unban them first.' });
    }

    const wasAlreadyActive = listing.status === 'active';
    const done = await logThen(
      req,
      res,
      'listing.approve',
      {
        targetType: 'listing',
        targetId: listing._id,
        summary: `Approved listing "${listing.title}"`,
        reason: bodyReason(req),
      },
      async () => {
        listing.status = 'active';
        await listing.save();
      }
    );
    if (!done) return;

    await noLog(req, 'listing.approve', {
      targetType: 'listing',
      targetId: listing._id,
      summary: `Approved listing "${listing.title}"`,
      reason: bodyReason(req),
    });

    if (!wasAlreadyActive) {
      await notify({
        userId: listing.seller,
        actorId: req.user._id,
        type: 'listing_approved',
        title: 'Your listing is live',
        body: `"${listing.title}" is now visible to buyers.`,
        link: `/listings/${listing._id}`,
      });
    }

    res.json(listing);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/admin/listings/:id/remove
async function removeListing(req, res) {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'Invalid listing id' });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    if (listing.status === 'removed') return res.json(listing);

    const held = await Payment.exists({ listing: listing._id, status: 'held' });
    if (held) {
      return res.status(409).json({
        error: 'Money is held for this listing. Refund or release the payment first (Payments page).',
      });
    }

    const wasUnderReview = listing.status === 'under_review';
    const done = await logThen(
      req,
      res,
      'listing.remove',
      {
        targetType: 'listing',
        targetId: listing._id,
        summary: `Removed listing "${listing.title}"`,
        reason: bodyReason(req),
      },
      async () => {
        listing.status = 'removed';
        await listing.save();
      }
    );
    if (!done) return;

    await Report.updateMany(
      { listing: listing._id, status: 'pending' },
      { status: 'reviewed_upheld' }
    );
    const seller = await User.findById(listing.seller);
    if (seller) {
      seller.reportCount += 1;
      seller.trustScore = calculateTrustScore(seller);
      await seller.save();
    }

    await noLog(req, 'listing.remove', {
      targetType: 'listing',
      targetId: listing._id,
      summary: `Removed listing "${listing.title}"`,
      reason: bodyReason(req),
    });

    // A listing that was never approved in the first place reads as "rejected"
    // to the seller; one that was live before and is now taken down reads as "removed"
    if (wasUnderReview) {
      await notify({
        userId: listing.seller,
        actorId: req.user._id,
        type: 'listing_rejected',
        title: "Your listing wasn't approved",
        body: `"${listing.title}" wasn't approved for SafeSwap.`,
        link: `/listings/${listing._id}`,
      });
    } else {
      await notify({
        userId: listing.seller,
        actorId: req.user._id,
        type: 'listing_removed',
        title: 'Your listing was removed',
        body: `"${listing.title}" was removed from SafeSwap.`,
        link: `/listings/${listing._id}`,
      });
    }

    res.json(listing);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- verification ----------

async function getVerificationQueue(req, res) {
  try {
    const users = await User.find({
      verificationPath: 'fallback',
      fallbackApproved: false,
      fallbackRejected: { $ne: true },
    })
      .select('fullName email studentRegNo phone location fallbackIdPhoto profilePicture emailVerified createdAt')
      .sort({ createdAt: 1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function approveFallbackVerification(req, res) {
  try {
    if (!isId(req.params.userId)) return res.status(400).json({ error: 'Invalid user id' });
    const user = await User.findById(req.params.userId).select('fullName email');
    if (!user) return res.status(404).json({ error: 'User not found' });

    // emailVerified is what login checks, so approving here also lets them log in
    const done = await logThen(
      req,
      res,
      'verification.approve',
      {
        targetType: 'user',
        targetId: user._id,
        summary: `Approved ID verification for ${user.fullName} (${user.email})`,
      },
      () =>
        User.updateOne({ _id: user._id }, { fallbackApproved: true, fallbackRejected: false, emailVerified: true })
    );
    if (!done) return;

    await notify({
      userId: user._id,
      actorId: req.user._id,
      type: 'verification_approved',
      title: "You're verified",
      body: 'Your account is approved — you can now log in.',
      link: '/profile',
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function rejectFallbackVerification(req, res) {
  try {
    if (!isId(req.params.userId)) return res.status(400).json({ error: 'Invalid user id' });
    const user = await User.findById(req.params.userId).select('fullName email');
    if (!user) return res.status(404).json({ error: 'User not found' });
    const reason = bodyReason(req);

    const done = await logThen(
      req,
      res,
      'verification.reject',
      {
        targetType: 'user',
        targetId: user._id,
        summary: `Rejected ID verification for ${user.fullName} (${user.email})`,
        reason,
      },
      () => User.updateOne({ _id: user._id }, { fallbackRejected: true, fallbackApproved: false })
    );
    if (!done) return;
    await noLog(req, 'verification.reject', {
      targetType: 'user',
      targetId: user._id,
      summary: `Rejected ID verification for ${user.fullName} (${user.email})`,
      reason,
    });

    await notify({
      userId: user._id,
      actorId: req.user._id,
      type: 'verification_rejected',
      title: 'Verification not approved',
      body: reason
        ? `Not approved: ${reason}`
        : 'Your verification was not approved. Please contact support or sign up again.',
      link: '/profile',
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- IMEI blacklist ----------

async function addBlacklistImei(req, res) {
  try {
    const { imei } = req.body;
    if (!imei) return res.status(400).json({ error: 'imei is required' });

    const existing = await BlacklistIMEI.findOne({ imei });
    if (existing) return res.status(409).json({ error: 'IMEI already blacklisted' });

    const entry = await BlacklistIMEI.create({ imei, addedBy: req.user._id });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getBlacklist(req, res) {
  try {
    const entries = await BlacklistIMEI.find().sort({ createdAt: -1 });
    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function removeBlacklistImei(req, res) {
  try {
    await BlacklistIMEI.findByIdAndDelete(req.params.id);
    res.json({ message: 'Removed from blacklist' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- payments ----------

async function getPayments(req, res) {
  try {
    const { status = 'all', search = '', view = 'all' } = req.query;
    const { page, limit, skip } = pageParams(req.query);

    const and = [];
    if (PAYMENT_STATUSES.includes(status)) and.push({ status });
    if (view === 'review') and.push({ needsReview: true });
    else if (view === 'stuck') and.push(stuckFilter());

    const term = String(search).trim().slice(0, 60);
    if (term) {
      const rx = new RegExp(escapeRegex(term), 'i');
      const or = [{ checkoutRequestId: rx }, { mpesaReceipt: rx }];
      const normalized = normalizeKenyanPhone(term);
      or.push(normalized ? { phone: normalized } : { phone: rx });

      const [users, listings] = await Promise.all([
        User.find({ $or: [{ fullName: rx }, { email: rx }] }).select('_id').limit(50).lean(),
        Listing.find({ title: rx }).select('_id').limit(50).lean(),
      ]);
      if (users.length) or.push({ buyer: { $in: users.map((u) => u._id) } });
      if (listings.length) or.push({ listing: { $in: listings.map((l) => l._id) } });
      and.push({ $or: or });
    }
    const query = and.length ? { $and: and } : {};

    const [payments, total, grouped, reviewCount, stuckCount] = await Promise.all([
      Payment.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(PAYMENT_POPULATE)
        .lean(),
      Payment.countDocuments(query),
      Payment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Payment.countDocuments({ needsReview: true }),
      Payment.countDocuments(stuckFilter()),
    ]);

    const counts = {};
    grouped.forEach((g) => {
      counts[g._id] = g.count;
    });

    res.json({
      payments: payments.map(shapePayment),
      counts,
      extra: { review: reviewCount, stuck: stuckCount },
      total,
      page,
      pages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/admin/payments/:id/status
async function updatePaymentStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const reason = bodyReason(req);

    if (!isId(id)) return res.status(400).json({ error: 'Invalid payment id' });
    if (!PAYMENT_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    if (reason.length < 3) {
      return res.status(400).json({ error: 'Please give a reason for this change' });
    }

    const payment = await Payment.findById(id);
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    const previous = payment.status;
    if (previous === status) {
      return res.status(400).json({ error: `This payment is already ${status}` });
    }

    if (status === 'held' || status === 'released') {
      const clash = await Payment.findOne({
        listing: payment.listing,
        _id: { $ne: payment._id },
        status: { $in: ['held', 'released'] },
      });
      if (clash) {
        return res.status(409).json({
          error: `Another payment for this listing is already ${clash.status}. Fix that one first.`,
        });
      }
    }

    // Record it in the activity log FIRST. If that fails, nothing is changed.
    const listingForLog = await Listing.findById(payment.listing).select('title').lean();
    let logEntry;
    try {
      logEntry = await logActionStrict(req, 'payment.status', {
        targetType: 'payment',
        targetId: payment._id,
        summary: `Payment ${payment.checkoutRequestId}: ${previous} -> ${status}${
          listingForLog ? ` (listing "${listingForLog.title}")` : ''
        }`,
        reason,
        meta: { from: previous, to: status, listingId: payment.listing },
      });
    } catch (err) {
      console.error('Audit log failed, status not changed:', err.message);
      return res.status(503).json({ error: LOG_FAILED_MESSAGE });
    }

    payment.status = status;
    payment.needsReview = false;
    try {
      await payment.save();
    } catch (saveErr) {
      await markLogFailed(logEntry, 'error');
      throw saveErr;
    }

    const listing = await Listing.findById(payment.listing);
    let listingJustSold = false;
    if (listing) {
      if (status === 'released') {
        if (listing.status !== 'sold') listingJustSold = true;
        listing.status = 'sold';
        listing.meetupConfirmed = true;
      } else if (previous === 'released' && listing.status === 'sold') {
        listing.status = 'active';
        listing.meetupConfirmed = false;
      }
      if (listing.isModified()) {
        try {
          await listing.save();
        } catch (saveErr) {
          await markLogFailed(logEntry, 'listing update failed');
          payment.status = previous;
          await payment.save();
          throw saveErr;
        }
      }
    }

    await finishPaymentLog(logEntry, listing, {
      targetType: 'payment',
      targetId: payment._id,
      summary: `Payment ${payment.checkoutRequestId}: ${previous} -> ${status}${
        listing ? ` (listing "${listing.title}")` : ''
      }`,
      reason,
      meta: {
        from: previous,
        to: status,
        listingId: payment.listing,
        listingStatusAfter: listing ? listing.status : null,
      },
    });

    const sellerId = listing ? listing.seller : null;
    const buyerId = payment.buyer;

    if (status === 'held' && sellerId) {
      await notify({
        userId: sellerId,
        actorId: req.user._id,
        type: 'payment_status',
        title: 'Payment received',
        body: `A buyer has paid for "${listing.title}" — arrange the meetup.`,
        link: `/listings/${payment.listing}`,
      });
    }
    if (status === 'failed' && buyerId) {
      await notify({
        userId: buyerId,
        actorId: req.user._id,
        type: 'payment_status',
        title: "Your payment didn't go through",
        body: listing ? `Your payment for "${listing.title}" didn't go through.` : "Your payment didn't go through.",
        link: `/listings/${payment.listing}`,
      });
    }
    if (status === 'refunded' && buyerId) {
      await notify({
        userId: buyerId,
        actorId: req.user._id,
        type: 'payment_status',
        title: 'Your refund was approved',
        body: listing
          ? `Your refund for "${listing.title}" was approved. We will send it to your M-Pesa and notify you once it is sent.`
          : 'Your refund was approved. We will send it to your M-Pesa and notify you once it is sent.',
        link: `/listings/${payment.listing}`,
      });
    }
    if (status === 'released' && sellerId) {
      await notify({
        userId: sellerId,
        actorId: req.user._id,
        type: 'payment_status',
        title: 'Payment released',
        body: `The buyer's payment for "${listing.title}" has been released. We are processing your payout and will notify you once it is sent to your M-Pesa.`,
        link: `/listings/${payment.listing}`,
      });
      if (listingJustSold) {
        await notify({
          userId: sellerId,
          actorId: req.user._id,
          type: 'listing_sold',
          title: 'Your item has been sold',
          body: `"${listing.title}" has been marked as sold.`,
          link: `/listings/${payment.listing}`,
        });
      }
    }

    res.json({
      payment: await loadPaymentForAdmin(payment._id),
      message: `Payment marked ${status}.${listing ? ` Listing is now ${listing.status}.` : ''}`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ---------- activity log ----------

async function getAuditLog(req, res) {
  try {
    const { page, limit, skip } = pageParams(req.query, 30);
    const [entries, total] = await Promise.all([
      AuditLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(),
    ]);
    res.json({ entries, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}




module.exports = {
  getOverview,
  getUsers,
  getUserById,
  setUserBan,
  verifyUserEmail,
  verifyAllWaiting,
  deleteUser,
  getFlaggedListings,
  getAllListings,
  approveListing,
  removeListing,
  getVerificationQueue,
  approveFallbackVerification,
  rejectFallbackVerification,
  addBlacklistImei,
  getBlacklist,
  removeBlacklistImei,
  getPayments,
  updatePaymentStatus,
  getAuditLog,
};