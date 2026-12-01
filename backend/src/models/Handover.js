const mongoose = require('mongoose');

const handoverSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number },
    paymentAt: { type: Date },
    checkoutRequestId: { type: String },

    // Only hashes are stored, never the raw token or code
    tokenHash: { type: String, index: true },
    codeHash: { type: String },

    status: { type: String, enum: ['shown', 'completed', 'replaced'], default: 'shown' },
    expiresAt: { type: Date, required: true },
    shownAt: { type: Date, default: Date.now },

    scannedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    scannedAt: { type: Date },
    method: { type: String, enum: ['qr', 'code'] },
    completedAt: { type: Date },
    failedAttempts: { type: Number, default: 0 },

    buyerMood: { type: String, enum: ['good', 'bad'] },
    buyerComment: { type: String, maxlength: 300 },
    buyerCommentAt: { type: Date },
    sellerMood: { type: String, enum: ['good', 'bad'] },
    sellerComment: { type: String, maxlength: 300 },
    sellerCommentAt: { type: Date },
  },
  { timestamps: true }
);

handoverSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Handover', handoverSchema);