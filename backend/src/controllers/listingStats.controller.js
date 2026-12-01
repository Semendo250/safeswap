const Listing = require('../models/Listing');
const ListingView = require('../models/ListingView');
const Favorite = require('../models/Favorite');
const Offer = require('../models/Offer');

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE = 20;

function countMap(rows, key = 'count') {
  return new Map(rows.map((r) => [String(r._id), r[key]]));
}

// A plain-words hint for the seller
function hintFor(l, views7, offers) {
  if (l.status !== 'active') return '';
  const ageDays = (Date.now() - new Date(l.createdAt).getTime()) / DAY_MS;
  if (ageDays < 2) return 'New listing. Give it a couple of days.';
  if (views7 < 3) return 'Few people are seeing this. Try a clearer title and better photos.';
  if (views7 >= 10 && offers === 0) return 'People look but nobody offers. The price may be too high.';
  if (offers > 0) return 'You have offers. Reply quickly to close the deal.';
  return '';
}

// GET /api/listings/mine/stats
async function myStats(req, res) {
  try {
    const listings = await Listing.find({ seller: req.user._id })
      .select('title price status photos createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const ids = listings.map((l) => l._id);
    const week = new Date(Date.now() - 7 * DAY_MS);

    const [views, views7, favs, offers] = await Promise.all([
      ListingView.aggregate([{ $match: { listing: { $in: ids } } }, { $group: { _id: '$listing', count: { $sum: 1 } } }]),
      ListingView.aggregate([
        { $match: { listing: { $in: ids }, createdAt: { $gte: week } } },
        { $group: { _id: '$listing', count: { $sum: 1 } } },
      ]),
      Favorite.aggregate([{ $match: { listing: { $in: ids } } }, { $group: { _id: '$listing', count: { $sum: 1 } } }]),
      Offer.aggregate([{ $match: { listing: { $in: ids } } }, { $group: { _id: '$listing', count: { $sum: 1 } } }]),
    ]);

    const vm = countMap(views);
    const v7 = countMap(views7);
    const fm = countMap(favs);
    const om = countMap(offers);

    res.json({
      listings: listings.map((l) => {
        const id = String(l._id);
        return {
          _id: l._id,
          title: l.title,
          price: l.price,
          status: l.status,
          photo: l.photos && l.photos[0],
          createdAt: l.createdAt,
          views: vm.get(id) || 0,
          views7: v7.get(id) || 0,
          favorites: fm.get(id) || 0,
          offers: om.get(id) || 0,
          hint: hintFor(l, v7.get(id) || 0, om.get(id) || 0),
        };
      }),
    });
  } catch (err) {
    console.error('myStats failed:', err.message);
    res.status(500).json({ error: 'Could not load your listing stats' });
  }
}

// GET /api/admin/listing-stats?days=7|30&filter=top|nooffers|noviews&page=
async function adminStats(req, res) {
  try {
    const days = parseInt(req.query.days, 10) === 30 ? 30 : 7;
    const filter = ['top', 'nooffers', 'noviews'].includes(req.query.filter) ? req.query.filter : 'top';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const since = new Date(Date.now() - days * DAY_MS);

    const active = await Listing.find({ status: 'active' })
      .select('title price category createdAt seller')
      .populate('seller', 'fullName')
      .limit(3000)
      .lean();
    const ids = active.map((l) => l._id);

    const [views, favs, offers] = await Promise.all([
      ListingView.aggregate([
        { $match: { listing: { $in: ids }, createdAt: { $gte: since } } },
        { $group: { _id: '$listing', count: { $sum: 1 } } },
      ]),
      Favorite.aggregate([{ $match: { listing: { $in: ids } } }, { $group: { _id: '$listing', count: { $sum: 1 } } }]),
      Offer.aggregate([
        { $match: { listing: { $in: ids }, createdAt: { $gte: since } } },
        { $group: { _id: '$listing', count: { $sum: 1 } } },
      ]),
    ]);
    const vm = countMap(views);
    const fm = countMap(favs);
    const om = countMap(offers);

    const rows = active.map((l) => {
      const id = String(l._id);
      const v = vm.get(id) || 0;
      const o = om.get(id) || 0;
      return {
        _id: l._id,
        title: l.title,
        price: l.price,
        category: l.category,
        sellerName: l.seller ? l.seller.fullName : 'Deleted user',
        createdAt: l.createdAt,
        views: v,
        favorites: fm.get(id) || 0,
        offers: o,
        conversion: v > 0 ? Math.round((o / v) * 1000) / 10 : null,
      };
    });

    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    const totals = {
      activeListings: rows.length,
      views: sum('views'),
      favorites: sum('favorites'),
      offers: sum('offers'),
      withViews: rows.filter((r) => r.views > 0).length,
      noViews: rows.filter((r) => r.views === 0).length,
      lookedAtNoOffers: rows.filter((r) => r.views >= 5 && r.offers === 0).length,
    };

    let list;
    if (filter === 'nooffers') {
      list = rows.filter((r) => r.views >= 5 && r.offers === 0).sort((a, b) => b.views - a.views);
    } else if (filter === 'noviews') {
      list = rows.filter((r) => r.views === 0).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else {
      list = rows.slice().sort((a, b) => b.views - a.views || b.favorites - a.favorites);
    }

    const total = list.length;
    res.json({
      days,
      totals,
      total,
      page,
      pages: Math.max(Math.ceil(total / PAGE), 1),
      listings: list.slice((page - 1) * PAGE, page * PAGE),
    });
  } catch (err) {
    console.error('adminStats failed:', err.message);
    res.status(500).json({ error: 'Could not load listing statistics' });
  }
}

module.exports = { myStats, adminStats };