const mongoose = require('mongoose');
const { ROLES } = require('../utils/adminPermissions');

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    studentRegNo: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    phone: { type: String, trim: true },
    location: { type: String, trim: true, maxlength: 100 },
    profilePicture: { type: String }, // Cloudinary URL

    // Verification
    verificationPath: {
      type: String,
      enum: ['university_email', 'fallback'],
      default: 'university_email',
    },
    emailVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    fallbackIdPhoto: { type: String }, // Cloudinary URL, only used on fallback path
    fallbackApproved: { type: Boolean, default: false }, // admin approves fallback accounts
    fallbackRejected: { type: Boolean, default: false }, // admin rejected the ID

    // Trust
    trustScore: { type: Number, default: 50 },
    completedSales: { type: Number, default: 0 },
    reportCount: { type: Number, default: 0 },
    ratingAverage: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },

    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    // Only meaningful when role === 'admin'. Changed only by the owner routes in adminAdmins.controller.js
    adminRole: { type: String, enum: ROLES, default: undefined },
    isBanned: { type: Boolean, default: false },

    // Referrals
    referralCode: { type: String, trim: true, uppercase: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    referrerRewarded: { type: Boolean, default: false },
    feeCredits: { type: Number, default: 0 },
    feeCreditsUsed: { type: Number, default: 0 },
    referralsRewarded: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Admins always show a trust score of 99. A non-admin never keeps an admin role.
userSchema.pre('save', function (next) {
  if (this.role === 'admin') this.trustScore = 99;
  else if (this.adminRole) this.adminRole = undefined;
  next();
});
// One phone number per account. Accounts with no number are ignored, so many can stay empty.
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $gt: '' } } });
userSchema.index({ referralCode: 1 }, { unique: true, partialFilterExpression: { referralCode: { $type: 'string' } } });

module.exports = mongoose.model('User', userSchema);