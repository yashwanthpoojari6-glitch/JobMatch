const express = require('express');
const router = express.Router();
const { registerUser, loginUser, getMe, updateEmployerProfile, updatePreferences } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiters');

// POST /api/auth/register — Create a new Worker, Employer, or Admin account
router.post('/register', authLimiter, registerUser);

// POST /api/auth/login — Authenticate via phone + password OR phone + OTP
router.post('/login', authLimiter, loginUser);

// GET  /api/auth/me — Return the logged-in user's profile (protected)
router.get('/me', protect, getMe);

// PUT  /api/auth/employer-profile — Update employer company name & profile
router.put('/employer-profile', protect, updateEmployerProfile);

// PUT  /api/auth/preferences — Update theme & privacy settings (WhatsApp/Gmail)
router.put('/preferences', protect, updatePreferences);

module.exports = router;

