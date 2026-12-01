const mongoose = require('mongoose');

// One row per viewer per listing per day. Deleted automatically after 90 days.
const viewSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
  viewer: { type: String, required: true }, // "u:<userId>" or "ip:<anonymous hash>"
  day: { type: String, required: true }, // YYYY-MM-DD (Nairobi time)
  createdAt: { type: Date, default: Date.now, index: { expires: 60 * 60 * 24 * 90 } },
});

viewSchema.index({ listing: 1, viewer: 1, day: 1 }, { unique: true });
viewSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ListingView', viewSchema);