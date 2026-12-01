const crypto = require('crypto');
const ListingView = require('../models/ListingView');

const EAT_MS = 3 * 60 * 60 * 1000;

// Records one view. Never throws and never slows the page down.
function recordView(listingId, sellerId, req) {
  try {
    if (req.user && (req.user.role === 'admin' || String(req.user._id) === String(sellerId))) return;

    const viewer = req.user
      ? `u:${req.user._id}`
      : `ip:${crypto
          .createHash('sha256')
          .update(`${req.ip || ''}|${req.headers['user-agent'] || ''}`)
          .digest('hex')
          .slice(0, 16)}`;
    const day = new Date(Date.now() + EAT_MS).toISOString().slice(0, 10);

    ListingView.create({ listing: listingId, viewer, day }).catch((err) => {
      if (err.code !== 11000) console.error('recordView failed:', err.message);
    });
  } catch (e) {
    // ignore
  }
}

module.exports = { recordView };