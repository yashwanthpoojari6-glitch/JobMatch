const mongoose = require('mongoose');

const otpCodeSchema = new mongoose.Schema(
  {
    identifier: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    purpose: {
      type: String,
      required: true,
      enum: ['signup', 'reset_password', 'verify_contact'],
    },
    codeHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-delete expired OTP documents via MongoDB TTL
otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpCodeSchema.index({ identifier: 1, purpose: 1 }, { unique: true });

const OtpCode = mongoose.model('OtpCode', otpCodeSchema);
module.exports = OtpCode;
