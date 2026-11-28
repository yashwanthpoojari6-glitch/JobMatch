const rateLimit = require('express-rate-limit');

const rateLimitHandler = (_req, res) => {
  return res.status(429).json({
    success: false,
    message: 'Too many requests. Please try again in a few minutes.',
  });
};

// Max 20 requests per 15 minutes per IP on login & register
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

// Max 5 OTP sends per 15 minutes per IP on /api/otp/send
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

// Max 30 uploads per 15 minutes per IP on Cloudinary media/voice/resume routes
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

module.exports = {
  authLimiter,
  otpLimiter,
  uploadLimiter,
};
