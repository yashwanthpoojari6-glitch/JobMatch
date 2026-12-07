const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const OtpCode = require('../models/OtpCode');
const { otpLimiter } = require('../middleware/rateLimiters');
const {
  INDIAN_MOBILE_REGEX,
  EMAIL_REGEX,
  normalizePhone,
  normalizeEmail,
} = require('../utils/profileHelpers');
const { hashOtpCode, verifyOtpHash, sendOtp } = require('../utils/otpProvider');

const router = express.Router();

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_SEC = 60;
const MAX_VERIFY_ATTEMPTS = 5;

// =============================================================================
// @desc    Send a 6-digit OTP verification code (signup or password reset)
// @route   POST /api/otp/send
// @access  Public (Rate-limited: 5 sends / 15 min per IP)
// =============================================================================
router.post('/send', otpLimiter, async (req, res) => {
  try {
    const cleanEmail = normalizeEmail(req.body?.email);
    const purpose = String(req.body?.purpose || '').trim();

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid Gmail / Email address.',
      });
    }

    if (!['signup', 'reset_password'].includes(purpose)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification purpose.',
      });
    }

    if (purpose === 'signup') {
      const emailTaken = await User.exists({ email: cleanEmail });
      if (emailTaken) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email is already registered.',
        });
      }

      if (req.body?.phone) {
        const cleanPhone = normalizePhone(req.body.phone);
        if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
          return res.status(400).json({
            success: false,
            message: 'Please enter a valid 10-digit Indian mobile number (starting with 6-9).',
          });
        }
        const phoneTaken = await User.exists({ phone: cleanPhone });
        if (phoneTaken) {
          return res.status(409).json({
            success: false,
            message: 'A user with this mobile number already exists.',
          });
        }
      }
    } else if (purpose === 'reset_password') {
      const targetUser = await User.findOne({ email: cleanEmail }).select('role status').lean();
      // Never leak account existence or allow Master Admin password resets via public email OTP
      if (!targetUser || targetUser.role === 'admin' || targetUser.status === 'suspended') {
        const skipReason = !targetUser
          ? 'unregistered_email'
          : targetUser.role === 'admin'
            ? 'admin_protected'
            : 'account_suspended';
        if (process.env.NODE_ENV !== 'production') {
          console.info(`[JobMatch OTP] Skipped reset_password (reason: ${skipReason})`);
        }
        return res.status(200).json({
          success: true,
          message: 'If an account matches this email, a 6-digit verification code has been sent.',
          cooldownSeconds: RESEND_COOLDOWN_SEC,
        });
      }
    }

    const existingOtp = await OtpCode.findOne({ identifier: cleanEmail, purpose });
    if (existingOtp && existingOtp.lastSentAt) {
      const elapsedSec = Math.floor((Date.now() - new Date(existingOtp.lastSentAt).getTime()) / 1000);
      if (elapsedSec < RESEND_COOLDOWN_SEC) {
        const retryAfterSeconds = RESEND_COOLDOWN_SEC - elapsedSec;
        return res.status(429).json({
          success: false,
          message: `Please wait ${retryAfterSeconds}s before requesting a new code.`,
          retryAfterSeconds,
        });
      }
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashOtpCode(cleanEmail, purpose, code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

    await OtpCode.findOneAndUpdate(
      { identifier: cleanEmail, purpose },
      {
        $set: {
          codeHash,
          attempts: 0,
          lastSentAt: now,
          expiresAt,
        },
      },
      { upsert: true, new: true }
    );

    await sendOtp({ channel: 'email', to: cleanEmail, code, purpose });

    return res.status(200).json({
      success: true,
      message:
        purpose === 'reset_password'
          ? 'If an account matches this email, a 6-digit verification code has been sent.'
          : 'A 6-digit verification code has been sent to your email.',
      cooldownSeconds: RESEND_COOLDOWN_SEC,
    });
  } catch (error) {
    console.error(
      `[JobMatch OTP] Send failed (${req.body?.purpose || 'unknown'}) for ${req.body?.email || 'unknown'}:`,
      error.message
    );
    return res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again.',
    });
  }
});

// =============================================================================
// @desc    Verify a 6-digit OTP code and issue a short-lived verificationToken
// @route   POST /api/otp/verify
// @access  Public
// =============================================================================
router.post('/verify', async (req, res) => {
  try {
    const cleanEmail = normalizeEmail(req.body?.email);
    const purpose = String(req.body?.purpose || '').trim();
    const cleanCode = String(req.body?.code || '').replace(/\D/g, '');

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (!['signup', 'reset_password'].includes(purpose)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification purpose.',
      });
    }

    if (!/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the 6-digit verification code.',
      });
    }

    const otpDoc = await OtpCode.findOne({ identifier: cleanEmail, purpose });
    if (!otpDoc || new Date(otpDoc.expiresAt).getTime() < Date.now()) {
      if (otpDoc) await OtpCode.deleteOne({ _id: otpDoc._id }).catch(() => {});
      return res.status(400).json({
        success: false,
        message: 'Verification code is invalid or expired. Please request a new code.',
      });
    }

    if (otpDoc.attempts >= MAX_VERIFY_ATTEMPTS) {
      await OtpCode.deleteOne({ _id: otpDoc._id }).catch(() => {});
      return res.status(429).json({
        success: false,
        message: 'Maximum verification attempts exceeded. Please request a new code.',
      });
    }

    const isMatch = verifyOtpHash(cleanEmail, purpose, cleanCode, otpDoc.codeHash);
    if (!isMatch) {
      otpDoc.attempts += 1;
      if (otpDoc.attempts >= MAX_VERIFY_ATTEMPTS) {
        await OtpCode.deleteOne({ _id: otpDoc._id }).catch(() => {});
        return res.status(429).json({
          success: false,
          message: 'Maximum verification attempts exceeded. Please request a new code.',
          remainingAttempts: 0,
        });
      }
      await otpDoc.save();
      const remainingAttempts = MAX_VERIFY_ATTEMPTS - otpDoc.attempts;
      return res.status(400).json({
        success: false,
        message: `Incorrect code. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining.`,
        remainingAttempts,
      });
    }

    await OtpCode.deleteOne({ _id: otpDoc._id });

    const verificationToken = jwt.sign(
      { email: cleanEmail, purpose, verified: true },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    return res.status(200).json({
      success: true,
      verified: true,
      verificationToken,
      message: 'Email verified successfully.',
    });
  } catch (error) {
    console.error('VerifyOtp Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error verifying code.',
    });
  }
});

// =============================================================================
// @desc    Reset password using a verified short-lived reset_password JWT
// @route   POST /api/otp/reset-password
// @access  Public
// =============================================================================
router.post('/reset-password', async (req, res) => {
  try {
    const verificationToken = String(req.body?.verificationToken || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!verificationToken) {
      return res.status(400).json({
        success: false,
        message: 'Verification token is required.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(verificationToken, process.env.JWT_SECRET);
    } catch {
      return res.status(400).json({
        success: false,
        message: 'Verification session expired. Please verify your email again.',
      });
    }

    if (!decoded?.verified || decoded.purpose !== 'reset_password' || !decoded.email) {
      return res.status(400).json({
        success: false,
        message: 'Invalid password reset token.',
      });
    }

    const user = await User.findOne({ email: normalizeEmail(decoded.email) }).select('+password');
    if (!user || user.role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Unable to reset password for this account.',
      });
    }

    user.password = newPassword;
    user.isEmailVerified = true;
    user.isVerified = true;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully! You can now sign in.',
    });
  } catch (error) {
    console.error('ResetPassword Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error resetting password.',
    });
  }
});

module.exports = router;
