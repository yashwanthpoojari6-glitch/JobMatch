const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { handleSingleUpload } = require('../middleware/uploadMiddleware');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');
const User = require('../models/User');
const Application = require('../models/Application');
const { applyBasicFields, serializeUser } = require('../utils/profileHelpers');
const {
  stripProtectedPerformanceFields,
  computePerformanceScorecard,
} = require('../utils/scorecardEngine');

const ALLOWED_ID_DOC_TYPES = [
  'Masked Aadhaar',
  'ITI / Trade Certificate',
  'Driving License',
  'Skill India Card',
];

// =============================================================================
// @desc    Update worker "My Profile" (basic info, location, track, trades,
//          skills, experience, expected wage, availability, workplace)
// @route   PUT /api/workers/profile
// @access  Private — Worker only
// =============================================================================
router.put('/profile', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    if (!user.workerProfile) {
      user.workerProfile = {};
    }

    // ANTI-CHEAT: Silently strip any protected scorecard / verification fields
    stripProtectedPerformanceFields(req.body);

    // Shared basic info: name, phone, email, location, locationLabel
    const basicError = await applyBasicFields(user, req.body);
    if (basicError) {
      return res.status(400).json({ success: false, message: basicError });
    }

    const {
      workerType: rawWorkerType,
      track,
      localTrades: rawLocalTrades,
      trades,
      skills,
      availability,
      bio,
      experience,
      experienceYears,
      expectedDailyWage,
      availableToday,
      previousCompany,
      companyIndustry,
    } = req.body;
    // Accept `track` / `trades` aliases used by the new My Profile form
    const workerType = rawWorkerType !== undefined ? rawWorkerType : track;
    const localTrades = rawLocalTrades !== undefined ? rawLocalTrades : trades;

    if (workerType && ['local', 'skilled', 'both'].includes(workerType)) {
      user.workerProfile.workerType = workerType;
    }

    if (localTrades !== undefined) {
      const rawTrades = Array.isArray(localTrades)
        ? localTrades
        : typeof localTrades === 'string'
        ? localTrades.split(',')
        : [];
      const seenTrades = new Set();
      const cleanTrades = [];
      for (const item of rawTrades) {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          const lower = trimmed.toLowerCase();
          if (trimmed.length > 0 && !seenTrades.has(lower)) {
            seenTrades.add(lower);
            cleanTrades.push(trimmed);
          }
        }
      }
      user.workerProfile.localTrades = cleanTrades;
    }

    if (skills !== undefined) {
      const rawSkills = Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',')
        : [];
      const seen = new Set();
      const cleanSkills = [];
      for (const item of rawSkills) {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          const lower = trimmed.toLowerCase();
          if (trimmed.length > 0 && !seen.has(lower)) {
            seen.add(lower);
            cleanSkills.push(trimmed);
          }
        }
      }
      user.workerProfile.skills = cleanSkills;
    }

    if (availability !== undefined) user.workerProfile.availability = availability;
    if (bio !== undefined) user.workerProfile.bio = String(bio).trim();
    if (experience !== undefined) user.workerProfile.experience = String(experience).trim();
    if (previousCompany !== undefined) user.workerProfile.previousCompany = typeof previousCompany === 'string' ? previousCompany.trim() : '';
    if (companyIndustry !== undefined) user.workerProfile.companyIndustry = typeof companyIndustry === 'string' ? companyIndustry.trim() : '';
    if (experienceYears !== undefined && experienceYears !== '') {
      const years = Number(experienceYears);
      if (Number.isNaN(years) || years < 0 || years > 60) {
        return res.status(400).json({ success: false, message: 'Experience must be between 0 and 60 years.' });
      }
      user.workerProfile.experienceYears = years;
    }
    if (expectedDailyWage !== undefined && expectedDailyWage !== '') {
      const wage = Number(expectedDailyWage);
      if (Number.isNaN(wage) || wage < 0) {
        return res.status(400).json({ success: false, message: 'Expected daily wage must be a positive number.' });
      }
      user.workerProfile.expectedDailyWage = wage;
    }
    if (typeof availableToday === 'boolean' && availableToday !== user.workerProfile.availableToday) {
      user.workerProfile.availableToday = availableToday;
      user.workerProfile.availabilityUpdatedAt = new Date();
    }

    user.markModified('workerProfile');
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Worker profile updated successfully.',
      user: serializeUser(user),
      data: { workerProfile: user.workerProfile },
    });
  } catch (err) {
    console.error('updateWorkerProfile error:', err);
    res.status(500).json({ success: false, message: 'Server error updating worker profile.' });
  }
});

// =============================================================================
// @desc    Toggle or set worker's "Ready to Work Today" live availability
// @route   PATCH /api/workers/availability
// @access  Private — Worker only
// =============================================================================
router.patch('/availability', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    if (!user.workerProfile) {
      user.workerProfile = {};
    }

    const { availableToday } = req.body;
    user.workerProfile.availableToday =
      typeof availableToday === 'boolean'
        ? availableToday
        : !user.workerProfile.availableToday;
    user.workerProfile.availabilityUpdatedAt = new Date();

    await user.save();

    res.status(200).json({
      success: true,
      message: `Availability updated: ${user.workerProfile.availableToday ? 'Available Now' : 'Booked Today'}.`,
      availableToday: user.workerProfile.availableToday,
      availabilityUpdatedAt: user.workerProfile.availabilityUpdatedAt,
      user: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        location: user.location,
        workerProfile: user.workerProfile,
      },
    });
  } catch (err) {
    console.error('updateWorkerAvailability error:', err);
    res.status(500).json({ success: false, message: 'Server error updating availability.' });
  }
});

// =============================================================================
// @desc    Employer discovery of workers actively free and ready today
// @route   GET /api/workers/available-today
// @access  Private — Employer & Admin only
// =============================================================================
router.get('/available-today', protect, authorize('employer', 'admin'), async (req, res) => {
  try {
    const { trade, skill, track, lat, lng, radiusKm, limit } = req.query;

    const filter = {
      role: 'worker',
      'workerProfile.availableToday': true,
    };

    if (track && ['local', 'skilled', 'both'].includes(track)) {
      filter['workerProfile.workerType'] = track;
    }

    const searchTrade = (trade || skill || '').trim();
    if (searchTrade) {
      const regex = new RegExp(searchTrade, 'i');
      filter.$or = [
        { 'workerProfile.localTrades': { $regex: regex } },
        { 'workerProfile.skills': { $regex: regex } },
        { name: { $regex: regex } },
      ];
    }

    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

    let query = User.find(filter).select('name phone email bio avatarUrl location locationLabel preferences workerProfile createdAt');

    if (lat !== undefined && lng !== undefined && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
      const maxDistanceMeters = (parseFloat(radiusKm) || 50) * 1000;
      filter.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: maxDistanceMeters,
        },
      };
      // $near inherently sorts by distance
      query = User.find(filter).select('name phone email bio avatarUrl location locationLabel preferences workerProfile createdAt');
    } else {
      query = query.sort({ 'workerProfile.availabilityUpdatedAt': -1 });
    }

    const rawWorkers = await query.limit(limitNum).lean();

    // Batch-fetch completed applications for accurate server-verified scorecards
    const workerIds = rawWorkers.map((w) => w._id);
    const completedApps = workerIds.length
      ? await Application.find({ worker: { $in: workerIds }, status: 'completed' })
          .select('worker status employerRating')
          .lean()
      : [];
    const appsByWorker = {};
    for (const app of completedApps) {
      const k = String(app.worker);
      if (!appsByWorker[k]) appsByWorker[k] = [];
      appsByWorker[k].push(app);
    }

    // Enforce worker privacy settings and attach compact tamper-proof score + tier
    const workers = rawWorkers.map((w) => {
      const prefs = w.preferences || {};
      const isPrivate = Boolean(prefs.privacyMode);
      const canWhatsApp = !isPrivate && prefs.allowDirectWhatsApp !== false;
      const canEmail = Boolean(w.email) && !isPrivate && prefs.allowDirectEmail !== false;
      const sc = computePerformanceScorecard(w, appsByWorker[String(w._id)] || []);
      return {
        ...w,
        phone: canWhatsApp ? w.phone : null,
        email: canEmail ? w.email : '',
        canWhatsApp,
        canEmail,
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
      };
    });

    res.status(200).json({
      success: true,
      count: workers.length,
      data: workers,
    });
  } catch (err) {
    console.error('getAvailableTodayWorkers error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching available workers.' });
  }
});

// =============================================================================
// @desc    Upload a work portfolio photo (max 4 per worker)
// @route   POST /api/workers/portfolio-photos
// @access  Private — Worker only
// =============================================================================
router.post('/portfolio-photos', protect, authorize('worker'), handleSingleUpload('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image file to upload.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    if (!user.workerProfile) user.workerProfile = {};
    if (!Array.isArray(user.workerProfile.workPhotos)) user.workerProfile.workPhotos = [];

    if (user.workerProfile.workPhotos.length >= 4) {
      return res.status(400).json({
        success: false,
        message: 'Maximum of 4 work portfolio photos allowed. Delete one before uploading another.',
      });
    }

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/portfolio',
      resourceType: 'image',
    });

    const caption = typeof req.body.caption === 'string' ? req.body.caption.trim().slice(0, 80) : '';
    user.workerProfile.workPhotos.push({
      url: uploaded.secureUrl,
      caption,
      uploadedAt: new Date(),
    });

    user.markModified('workerProfile');
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Work photo uploaded successfully.',
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('uploadPortfolioPhoto error:', err);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? err.message : 'Server error uploading work photo.',
    });
  }
});

// =============================================================================
// @desc    Delete a work portfolio photo
// @route   DELETE /api/workers/portfolio-photos/:photoId
// @access  Private — Worker only
// =============================================================================
router.delete('/portfolio-photos/:photoId', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    const photos = user.workerProfile?.workPhotos || [];
    const target = photos.find((p) => String(p._id) === String(req.params.photoId));
    if (!target) {
      return res.status(404).json({ success: false, message: 'Work photo not found.' });
    }

    user.workerProfile.workPhotos = photos.filter((p) => String(p._id) !== String(req.params.photoId));
    user.markModified('workerProfile');
    await user.save();

    if (target.url) {
      deleteFromCloudinaryByUrl(target.url);
    }

    res.status(200).json({
      success: true,
      message: 'Work photo removed.',
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('deletePortfolioPhoto error:', err);
    res.status(500).json({ success: false, message: 'Server error deleting work photo.' });
  }
});

// =============================================================================
// @desc    Submit Government / Trade ID for Admin Verification
// @route   POST /api/workers/id-verification
// @access  Private — Worker only
// =============================================================================
router.post('/id-verification', protect, authorize('worker'), handleSingleUpload('document'), async (req, res) => {
  try {
    const docType = typeof req.body.docType === 'string' ? req.body.docType.trim() : '';
    if (!ALLOWED_ID_DOC_TYPES.includes(docType)) {
      return res.status(400).json({
        success: false,
        message: `Document type must be one of: ${ALLOWED_ID_DOC_TYPES.join(', ')}.`,
      });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an image of your ID document.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    if (!user.workerProfile) user.workerProfile = {};

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/portfolio',
      resourceType: 'image',
    });

    const oldUrl = user.workerProfile.idProof?.docUrl;

    user.workerProfile.idProof = {
      docType,
      docUrl: uploaded.secureUrl,
      status: 'pending',
      rejectionReason: '',
      submittedAt: new Date(),
      verifiedAt: null,
    };
    user.workerProfile.isVerifiedWorker = false;
    user.markModified('workerProfile');
    await user.save();

    if (oldUrl && oldUrl !== uploaded.secureUrl) {
      deleteFromCloudinaryByUrl(oldUrl);
    }

    res.status(200).json({
      success: true,
      message: 'ID proof submitted for admin verification.',
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('submitIdVerification error:', err);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? err.message : 'Server error submitting ID proof.',
    });
  }
});

module.exports = router;
