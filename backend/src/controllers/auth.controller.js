const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const cloudinary = require('../config/cloudinary');
const { normalizeKenyanPhone } = require('../utils/phone');
const { generateOtp, storeOtp, verifyOtp, sendOtpEmail, isUniversityEmail } = require('../utils/otp');
const { notifyAdmins } = require('../utils/notify');
const { getReferralSettings } = require('../utils/referralSettings');
const { permissionsFor } = require('../utils/adminPermissions');

const PHONE_ERROR = 'Enter a valid Kenyan phone number, e.g. 0712 345 678';
const PHONE_TAKEN = 'This phone number is already registered to another account';

// Is this number already on someone else's account? (exceptUserId lets people keep their own number)
async function phoneInUse(phone, exceptUserId) {
  const query = { phone };
  if (exceptUserId) query._id = { $ne: exceptUserId };
  return !!(await User.exists(query));
}

// Two people saving the same number at the same moment: the database refuses the second one
function isPhoneDuplicate(err) {
  if (!err || err.code !== 11000) return false;
  if (err.keyPattern) return Object.prototype.hasOwnProperty.call(err.keyPattern, 'phone');
  return /phone/i.test(err.message || '');
}
const EMAIL_TIMEOUT_MS = 20000;

// Verification emails can't be delivered from the current host, so by default signup
// does not send a code and accounts are approved by an admin instead.
// Set EMAIL_OTP_ENABLED=true in the environment once email delivery works.
const EMAIL_OTP_ENABLED = process.env.EMAIL_OTP_ENABLED === 'true';

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Treat empty values and the text "undefined" / "null" (left behind by bad form
// submissions) as "no reg number", so they are never stored or shown
function cleanRegNo(value) {
  if (value === undefined || value === null) return undefined;
  const v = String(value).trim();
  if (!v || ['undefined', 'null'].includes(v.toLowerCase())) return undefined;
  return v.slice(0, 40);
}

function publicUser(user) {
  const isAdmin = user.role === 'admin';
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    // Computed from the same map the server enforces, so the menu can never disagree with the API
    adminRole: isAdmin ? user.adminRole || '' : '',
    permissions: isAdmin ? permissionsFor(user.adminRole) : [],
    trustScore: user.trustScore,
    verificationPath: user.verificationPath,
    emailVerified: user.emailVerified,
    phone: user.phone || '',
    studentRegNo: cleanRegNo(user.studentRegNo) || '',
    location: user.location || '',
    profilePicture: user.profilePicture || '',
  };
}
async function discardUpload(file) {
  if (!file?.filename) return;
  try {
    await cloudinary.uploader.destroy(file.filename);
  } catch (err) {
    // best effort only
  }
}

function publicIdFromUrl(url) {
  const m = /\/upload\/(?:v\d+\/)?(safeswap-profiles\/[^.]+)\.[A-Za-z0-9]+$/.exec(url || '');
  return m ? m[1] : null;
}

async function deleteImageByUrl(url) {
  const id = publicIdFromUrl(url);
  if (!id) return;
  try {
    await cloudinary.uploader.destroy(id);
  } catch (err) {
    // best effort only
  }
}

// POST /api/auth/signup
async function signup(req, res) {
  let accountSaved = false;
  try {
    const { fullName, email, password } = req.body;
    const regNo = cleanRegNo(req.body.studentRegNo);
    const rawPhone = (req.body.phone || '').trim();

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    let error = null;
    let status = 400;
    let existing = null;

    if (!fullName || !email || !password || !rawPhone) {
      error = 'Missing required fields';
    } else if (!passwordRegex.test(password)) {
      error =
        'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character';
    } else if (!normalizeKenyanPhone(rawPhone)) {
      error = PHONE_ERROR;
    } else {
      existing = await User.findOne({ email: String(email).toLowerCase().trim() });
      if (existing && existing.emailVerified) {
        error = 'Email already registered';
        status = 409;
      } else if (existing && existing.isBanned) {
        error = 'Account banned';
        status = 403;
      }
    }

        if (!error) {
      // An account that signed up before and is signing up again may keep its own number
      if (await phoneInUse(normalizeKenyanPhone(rawPhone), existing && existing._id)) {
        error = PHONE_TAKEN;
        status = 409;
      }
    }
        // Optional referral code from a friend
    let referrer = null;
    const refCode = String(req.body.referralCode || '').trim().toUpperCase();
    if (!error && refCode && !existing) {
      const rs = await getReferralSettings();
      if (rs.enabled) {
        referrer = await User.findOne({ referralCode: refCode }).select('_id isBanned');
        if (!referrer || referrer.isBanned) {
          error = 'That referral code is not valid. Check it or leave it empty.';
          status = 400;
        }
      }
    }

    if (error) {
      await discardUpload(req.file);
      return res.status(status).json({ error });
    }

    const emailLower = String(email).toLowerCase().trim();
    const hashedPassword = await bcrypt.hash(password, 10);
    const verificationPath = isUniversityEmail(emailLower) ? 'university_email' : 'fallback';
    const phone = normalizeKenyanPhone(rawPhone);

    let user;
    if (existing) {
      const oldPicture = existing.profilePicture;
      existing.fullName = fullName;
      // Keep a real reg number if there is one; drop leftover junk like "undefined"
      existing.studentRegNo = regNo || cleanRegNo(existing.studentRegNo);
      existing.password = hashedPassword;
      existing.phone = phone;
      existing.verificationPath = verificationPath;
      // Signing up again puts the account back in the review queue
      existing.fallbackApproved = false;
      existing.fallbackRejected = false;
      if (req.file) existing.profilePicture = req.file.path;
      await existing.save();
      accountSaved = true;
      user = existing;
      if (req.file && oldPicture) await deleteImageByUrl(oldPicture);
    } else {
      user = await User.create({
        fullName,
        studentRegNo: regNo,
        email: emailLower,
        password: hashedPassword,
        phone,
        profilePicture: req.file ? req.file.path : undefined,
        verificationPath,
                referredBy: referrer ? referrer._id : undefined,
        feeCredits: referrer ? 1 : 0,
      });
      accountSaved = true;
    }

    // Verification code by email: only attempted when EMAIL_OTP_ENABLED=true.
    // It never blocks or fails signup. When it's off, an admin approves the account.
    if (EMAIL_OTP_ENABLED) {
      const otp = generateOtp();
      storeOtp(user.email, otp)
        .then(() => withTimeout(sendOtpEmail(user.email, otp), EMAIL_TIMEOUT_MS, 'Email sending timed out'))
        .catch((mailErr) => {
          console.error('Signup: verification email did not send (non-fatal):', mailErr.message);
        });
    }

    // Let admins know, regardless of path, since both currently need a manual
    // approval action to become usable while email delivery is unreliable.
    notifyAdmins({
      type: 'new_verification_request',
      title: 'New verification to review',
      body: `${user.fullName} signed up (${
        verificationPath === 'fallback' ? 'ID photo' : 'university email'
      }) and needs approval.`,
      link: verificationPath === 'fallback' ? '/admin/verification' : '/admin/users',
      permission: ['verification.manage', 'users.manage'],
      permission: ['verification.manage', 'users.manage'],
    }).catch(() => {});

    res.status(201).json({
      message: 'Your details have been submitted successfully. Kindly wait for approval.',
      verificationPath,
      userId: user._id,
    });
  } catch (err) {
    if (!accountSaved) await discardUpload(req.file);
    if (isPhoneDuplicate(err)) return res.status(409).json({ error: PHONE_TAKEN });
    res.status(500).json({ error: err.message });
  }
}

// GET /api/auth/approval-status/:userId
// Public on purpose: the signup screen uses it before the person can log in.
// It returns one status word only, never any account details.
async function getApprovalStatus(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    const { userId } = req.params;
    if (!/^[a-f\d]{24}$/i.test(userId)) return res.json({ status: 'not_found' });

    const user = await User.findById(userId).select('emailVerified isBanned fallbackRejected').lean();
    if (!user) return res.json({ status: 'not_found' });

    let status = 'pending';
    if (user.isBanned) status = 'rejected';
    else if (user.emailVerified) status = 'approved';
    else if (user.fallbackRejected) status = 'rejected';

    res.json({ status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// POST /api/auth/verify-otp
async function verifyOtpHandler(req, res) {
  try {
    const { email, otp } = req.body;
    const isValid = await verifyOtp(email.toLowerCase(), otp);
    if (!isValid) return res.status(400).json({ error: 'Invalid or expired code' });

    const user = await User.findOneAndUpdate(
      { email: email.toLowerCase() },
      { emailVerified: true },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    const token = signToken(user._id);
    res.json({
      message: 'Email verified',
      token,
      user: publicUser(user),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// POST /api/auth/resend-otp
async function resendOtp(req, res) {
  try {
    if (!EMAIL_OTP_ENABLED) {
      return res.status(503).json({
        error: 'Email codes are turned off right now. An admin will approve your account.',
      });
    }

    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ error: 'No account found for this email' });
    if (user.emailVerified) return res.status(400).json({ error: 'Email already verified' });

    const otp = generateOtp();
    await storeOtp(user.email, otp);
    try {
      await withTimeout(sendOtpEmail(user.email, otp), EMAIL_TIMEOUT_MS, 'Email sending timed out');
    } catch (mailErr) {
      console.error('Resend: could not send the verification email:', mailErr.message);
      return res
        .status(503)
        .json({ error: "We couldn't send the code right now. Please try again in a few minutes." });
    }

    res.json({ message: 'A new code has been sent' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ error: 'No account found with this email' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Incorrect password' });

    if (!user.emailVerified) {
      return res.status(403).json({
        error: 'Your account is still waiting for admin approval. Please try again a little later.',
      });
    }
    if (user.isBanned) return res.status(403).json({ error: 'Account banned' });

    const token = signToken(user._id);
    res.json({
      token,
      user: publicUser(user),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// GET /api/auth/me
async function getMe(req, res) {
  res.json(publicUser(req.user));
}

// PATCH /api/auth/me
async function updateProfile(req, res) {
  try {
    const updates = {};
    const { phone, location } = req.body;

    if (phone !== undefined) {
      const trimmed = String(phone).trim();
      if (trimmed === '') {
        updates.phone = '';
      } else {
        const normalized = normalizeKenyanPhone(trimmed);
        if (!normalized) {
          await discardUpload(req.file);
          return res.status(400).json({ error: PHONE_ERROR });
        }
                if (await phoneInUse(normalized, req.user._id)) {
          await discardUpload(req.file);
          return res.status(409).json({ error: PHONE_TAKEN });
        }
        updates.phone = normalized;
      }
    }

    if (location !== undefined) {
      const trimmed = String(location).trim();
      if (trimmed.length > 100) {
        await discardUpload(req.file);
        return res.status(400).json({ error: 'Location must be 100 characters or fewer' });
      }
      updates.location = trimmed;
    }
        if (req.body.studentRegNo !== undefined) {
      const rawReg = String(req.body.studentRegNo).trim();
      if (rawReg.length > 40) {
        await discardUpload(req.file);
        return res.status(400).json({ error: 'Registration number must be 40 characters or fewer' });
      }
      const cleaned = cleanRegNo(rawReg);
      if (cleaned) updates.studentRegNo = cleaned;
      else updates.$unset = { studentRegNo: 1 }; // empty means remove it
    }

    const oldPicture = req.user.profilePicture;
    if (req.file) updates.profilePicture = req.file.path;

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (req.file && oldPicture) await deleteImageByUrl(oldPicture);

    res.json(publicUser(user));
    } catch (err) {
    await discardUpload(req.file);
    if (isPhoneDuplicate(err)) return res.status(409).json({ error: PHONE_TAKEN });
    res.status(500).json({ error: err.message });
  }
}

// POST /api/auth/forgot-password
// Simple per-IP limit for the reset endpoints: 8 tries per 10 minutes
const resetHits = new Map();
function resetLimited(req) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  let e = resetHits.get(key);
  if (!e || now > e.reset) {
    e = { count: 0, reset: now + 10 * 60 * 1000 };
    resetHits.set(key, e);
  }
  e.count += 1;
  return e.count > 8;
}

const RESET_TOKEN_MS = 15 * 60 * 1000;
const RESET_MISMATCH = 'The email and phone number do not match any account. Check them and try again.';

// POST /api/auth/forgot-password   body: { email, phone }
// No email is sent: the token is shown on screen, but only if the email AND the registered phone match.
async function forgotPassword(req, res) {
  try {
    if (resetLimited(req)) {
      return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    }
    const email = String(req.body.email || '').toLowerCase().trim();
    const phone = normalizeKenyanPhone(String(req.body.phone || '').trim());
    if (!email || !phone) {
      return res.status(400).json({ error: 'Enter your registered email and phone number.' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.phone || user.phone !== phone) {
      return res.status(404).json({ error: RESET_MISMATCH });
    }
    if (user.role === 'admin') {
      return res.status(403).json({ error: 'Admin passwords cannot be reset here. Contact the developer.' });
    }
    if (user.isBanned) return res.status(403).json({ error: 'Account banned' });

    const token = crypto.randomBytes(32).toString('hex'); // 64 characters
    await PasswordResetToken.deleteMany({ email: user.email });
    await PasswordResetToken.create({ email: user.email, token });

    res.json({
      token,
      expiresInMinutes: RESET_TOKEN_MS / 60000,
      message: 'Reset token created. Enter your new password to finish.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
// POST /api/auth/reset-password
async function resetPassword(req, res) {
  try {
    const { email, token, newPassword } = req.body;

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character',
      });
    }

    if (resetLimited(req)) {
      return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    }
    const record = await PasswordResetToken.findOne({
      email: String(email || '').toLowerCase().trim(),
      token: String(token || '').trim(),
    });
    const age = record && record.createdAt ? Date.now() - new Date(record.createdAt).getTime() : 0;
    if (!record || age > RESET_TOKEN_MS) {
      if (record) await PasswordResetToken.deleteOne({ _id: record._id });
      return res.status(400).json({ error: 'Invalid or expired reset token. Please start again.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const user = await User.findOneAndUpdate(
      { email: email.toLowerCase() },
      { password: hashedPassword },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    await PasswordResetToken.deleteOne({ _id: record._id });

    res.json({ message: 'Password reset successful' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  signup,
  getApprovalStatus,
  verifyOtpHandler,
  login,
  getMe,
  updateProfile,
  resendOtp,
  forgotPassword,
  resetPassword,
};