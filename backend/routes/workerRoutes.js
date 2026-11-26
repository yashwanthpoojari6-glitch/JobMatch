const mongoose = require('mongoose');
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  handleSingleUpload,
  handleVoiceIntroUpload,
  handleWorkSampleUpload,
} = require('../middleware/uploadMiddleware');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');
const {
  WORKER_TRADE_TAGS,
  ENDORSEMENT_KEYS,
  getNormalizedEndorsements,
  computeWorkerReliabilityScore,
  getEffectiveRateCard,
  getEffectiveWorkSamples,
  buildPublicWorkerPass,
} = require('../utils/workerHelpers');
const User = require('../models/User');
const Application = require('../models/Application');
const { applyBasicFields, serializeUser, cleanStringList } = require('../utils/profileHelpers');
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
      user.workerProfile.isAvailableNow = availableToday;
      user.isAvailableNow = availableToday;
      user.workerProfile.availabilityUpdatedAt = new Date();
    }
    if (req.body.city !== undefined) {
      user.workerProfile.city = String(req.body.city || '').trim();
    }
    if (req.body.pincode !== undefined) {
      user.workerProfile.pincode = String(req.body.pincode || '').trim().slice(0, 10);
    }
    user.workerProfile.reliabilityScore = computeWorkerReliabilityScore(user.workerProfile);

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
// @desc    Toggle or set worker's live availability ("Available for Work Today")
//          with optional location/city/pincode sync & real-time Socket broadcast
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

    const rawToggle =
      req.body.isAvailableNow !== undefined ? req.body.isAvailableNow : req.body.availableToday;
    const currentStatus = Boolean(
      user.isAvailableNow || user.workerProfile.isAvailableNow || user.workerProfile.availableToday
    );
    const nextStatus = typeof rawToggle === 'boolean' ? rawToggle : !currentStatus;

    user.isAvailableNow = nextStatus;
    user.workerProfile.isAvailableNow = nextStatus;
    user.workerProfile.availableToday = nextStatus;
    user.workerProfile.availabilityUpdatedAt = new Date();

    const coords = Array.isArray(req.body.location?.coordinates)
      ? req.body.location.coordinates
      : Array.isArray(req.body.coordinates)
        ? req.body.coordinates
        : null;
    if (coords && coords.length === 2) {
      const [lng, lat] = coords.map(Number);
      if (
        Number.isFinite(lng) &&
        Number.isFinite(lat) &&
        lng >= -180 &&
        lng <= 180 &&
        lat >= -90 &&
        lat <= 90
      ) {
        user.location = { type: 'Point', coordinates: [lng, lat] };
      }
    }

    if (req.body.city !== undefined) {
      const cleanCity = String(req.body.city || '').trim();
      user.city = cleanCity;
      user.workerProfile.city = cleanCity;
      if (cleanCity && !user.locationLabel) {
        user.locationLabel = cleanCity;
      }
    }
    if (req.body.pincode !== undefined) {
      const cleanPincode = String(req.body.pincode || '').trim().slice(0, 10);
      user.pincode = cleanPincode;
      user.workerProfile.pincode = cleanPincode;
    }
    if (req.body.locationLabel !== undefined) {
      user.locationLabel = String(req.body.locationLabel || '').trim();
    }

    user.markModified('workerProfile');
    await user.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('worker_availability_changed', {
        workerId: String(user._id),
        name: user.name,
        isAvailableNow: nextStatus,
        availableToday: nextStatus,
        city: user.city || user.workerProfile.city || '',
        pincode: user.pincode || user.workerProfile.pincode || '',
        locationLabel: user.locationLabel || '',
        primaryTrade: user.workerProfile.rateCard?.primaryTrade || user.workerProfile.localTrades?.[0] || '',
        localTrades: user.workerProfile.localTrades || [],
        reliabilityScore: computeWorkerReliabilityScore(user.workerProfile),
        rateCard: getEffectiveRateCard(user.workerProfile),
        updatedAt: user.workerProfile.availabilityUpdatedAt,
      });
    }

    res.status(200).json({
      success: true,
      message: `Availability updated: ${nextStatus ? 'Available Now' : 'Booked Today'}.`,
      isAvailableNow: nextStatus,
      availableToday: nextStatus,
      availabilityUpdatedAt: user.workerProfile.availabilityUpdatedAt,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('updateWorkerAvailability error:', err);
    res.status(500).json({ success: false, message: 'Server error updating availability.' });
  }
});

// =============================================================================
// @desc    Update worker Rate Card & trade specialties
// @route   PATCH /api/workers/rate-card
// @access  Private — Worker only
// =============================================================================
router.patch('/rate-card', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }
    if (!user.workerProfile) user.workerProfile = {};

    const hourlyRate = Math.max(0, Number(req.body.hourlyRate) || 0);
    const dailyRate = Math.max(0, Number(req.body.dailyRate) || 0);
    const experienceYears = Math.min(60, Math.max(0, Number(req.body.experienceYears) || 0));
    const primaryTrade =
      typeof req.body.primaryTrade === 'string' ? req.body.primaryTrade.trim() : '';
    const secondaryTrades = cleanStringList(req.body.secondaryTrades).filter(
      (t) => t.toLowerCase() !== primaryTrade.toLowerCase()
    );

    user.workerProfile.rateCard = {
      hourlyRate,
      dailyRate,
      experienceYears,
      primaryTrade,
      secondaryTrades,
    };
    if (dailyRate > 0) user.workerProfile.expectedDailyWage = dailyRate;
    user.workerProfile.experienceYears = experienceYears;

    // Keep localTrades synced so existing job/trade matching stays aligned
    const mergedTrades = cleanStringList([
      primaryTrade,
      ...secondaryTrades,
      ...(Array.isArray(user.workerProfile.localTrades) ? user.workerProfile.localTrades : []),
    ]);
    user.workerProfile.localTrades = mergedTrades;
    user.workerProfile.reliabilityScore = computeWorkerReliabilityScore(user.workerProfile);

    user.markModified('workerProfile');
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Rate card & trade specialties updated.',
      rateCard: user.workerProfile.rateCard,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('updateRateCard error:', err);
    res.status(500).json({ success: false, message: 'Server error updating rate card.' });
  }
});

// =============================================================================
// @desc    Upload / replace or remove 15-second worker voice introduction
// @route   POST /api/workers/voice-intro
// @access  Private — Worker only
// =============================================================================
router.post('/voice-intro', protect, authorize('worker'), handleVoiceIntroUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please record an audio clip first.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }
    if (!user.workerProfile) user.workerProfile = {};

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/voice-intros',
      resourceType: 'auto',
      isAudio: true,
    });

    const previousUrl = user.workerProfile.voiceIntroUrl;
    user.workerProfile.voiceIntroUrl = uploaded.secureUrl;
    user.markModified('workerProfile');
    await user.save();

    if (previousUrl && previousUrl !== uploaded.secureUrl) {
      deleteFromCloudinaryByUrl(previousUrl);
    }

    res.status(200).json({
      success: true,
      message: 'Voice intro uploaded successfully!',
      voiceIntroUrl: uploaded.secureUrl,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('uploadVoiceIntro error:', err);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? err.message : 'Server error uploading voice intro.',
    });
  }
});

router.delete('/voice-intro', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }
    if (!user.workerProfile) user.workerProfile = {};

    const previousUrl = user.workerProfile.voiceIntroUrl;
    user.workerProfile.voiceIntroUrl = '';
    user.markModified('workerProfile');
    await user.save();

    if (previousUrl) {
      deleteFromCloudinaryByUrl(previousUrl);
    }

    res.status(200).json({
      success: true,
      message: 'Voice intro removed.',
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('deleteVoiceIntro error:', err);
    res.status(500).json({ success: false, message: 'Server error removing voice intro.' });
  }
});

// =============================================================================
// @desc    Upload or delete worker proof-of-work photo/video samples (max 12)
// @route   POST /api/workers/work-samples
// @access  Private — Worker only
// =============================================================================
router.post('/work-samples', protect, authorize('worker'), handleWorkSampleUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image or video clip.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }
    if (!user.workerProfile) user.workerProfile = {};
    if (!Array.isArray(user.workerProfile.workSamples)) user.workerProfile.workSamples = [];

    if (user.workerProfile.workSamples.length >= 12) {
      return res.status(400).json({
        success: false,
        message: 'Maximum of 12 work samples allowed. Remove one before uploading another.',
      });
    }

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/work-samples',
      resourceType: 'auto',
    });

    const rawTag = typeof req.body.tradeTag === 'string' ? req.body.tradeTag.trim() : '';
    const tradeTag = WORKER_TRADE_TAGS.includes(rawTag)
      ? rawTag
      : rawTag.slice(0, 60) || user.workerProfile.rateCard?.primaryTrade || 'General Trade';
    const caption = typeof req.body.caption === 'string' ? req.body.caption.trim().slice(0, 160) : '';
    const mediaType =
      req.file.mimetype.startsWith('video/') || uploaded.resourceType === 'video'
        ? 'video'
        : 'image';

    user.workerProfile.workSamples.unshift({
      mediaUrl: uploaded.secureUrl,
      mediaType,
      tradeTag,
      caption,
      verifiedByEmployer: false,
      createdAt: new Date(),
    });
    user.workerProfile.reliabilityScore = computeWorkerReliabilityScore(user.workerProfile);

    user.markModified('workerProfile');
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Work sample uploaded successfully.',
      sample: user.workerProfile.workSamples[0],
      workSamples: user.workerProfile.workSamples,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('uploadWorkSample error:', err);
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? err.message : 'Server error uploading work sample.',
    });
  }
});

router.delete('/work-samples/:sampleId', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    const samples = user.workerProfile?.workSamples || [];
    const target = samples.find((s) => String(s._id) === String(req.params.sampleId));
    if (!target) {
      return res.status(404).json({ success: false, message: 'Work sample not found.' });
    }

    user.workerProfile.workSamples = samples.filter(
      (s) => String(s._id) !== String(req.params.sampleId)
    );
    user.workerProfile.reliabilityScore = computeWorkerReliabilityScore(user.workerProfile);
    user.markModified('workerProfile');
    await user.save();

    if (target.mediaUrl) {
      deleteFromCloudinaryByUrl(target.mediaUrl);
    }

    res.status(200).json({
      success: true,
      message: 'Work sample deleted.',
      workSamples: user.workerProfile.workSamples,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('deleteWorkSample error:', err);
    res.status(500).json({ success: false, message: 'Server error deleting work sample.' });
  }
});

// =============================================================================
// @desc    Nearby worker discovery filtered by trade, city/pincode, radius
//          sorted by live availability + reliabilityScore
// @route   GET /api/workers/nearby
// @access  Private (Authenticated users / Employers)
// =============================================================================
router.get('/nearby', protect, async (req, res) => {
  try {
    const { trade, skill, track, city, pincode, availableOnly, lat, lng, radiusKm, limit } = req.query;

    const filter = {
      role: 'worker',
      status: 'active',
    };

    const andConditions = [];
    if (availableOnly === 'true') {
      andConditions.push({
        $or: [
          { isAvailableNow: true },
          { 'workerProfile.isAvailableNow': true },
          { 'workerProfile.availableToday': true },
        ],
      });
    }

    if (track && ['local', 'skilled', 'both'].includes(track)) {
      filter['workerProfile.workerType'] = track;
    }

    const searchTrade = (trade || skill || '').trim();
    if (searchTrade) {
      const regex = new RegExp(searchTrade, 'i');
      andConditions.push({
        $or: [
          { 'workerProfile.rateCard.primaryTrade': { $regex: regex } },
          { 'workerProfile.rateCard.secondaryTrades': { $regex: regex } },
          { 'workerProfile.localTrades': { $regex: regex } },
          { 'workerProfile.skills': { $regex: regex } },
          { name: { $regex: regex } },
        ],
      });
    }

    if (city && city.trim()) {
      const cityRegex = new RegExp(city.trim(), 'i');
      andConditions.push({
        $or: [
          { city: { $regex: cityRegex } },
          { 'workerProfile.city': { $regex: cityRegex } },
          { locationLabel: { $regex: cityRegex } },
        ],
      });
    }

    if (pincode && pincode.trim()) {
      const pinRegex = new RegExp(`^${pincode.trim()}`);
      andConditions.push({
        $or: [{ pincode: { $regex: pinRegex } }, { 'workerProfile.pincode': { $regex: pinRegex } }],
      });
    }

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    if (lat !== undefined && lng !== undefined && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
      const maxDistanceMeters = Math.min(parseFloat(radiusKm) || 50, 100) * 1000;
      filter.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: maxDistanceMeters,
        },
      };
    }

    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 40));
    const rawWorkers = await User.find(filter)
      .select(
        'name phone email bio avatarUrl city pincode isAvailableNow location locationLabel preferences workerProfile createdAt'
      )
      .limit(limitNum)
      .lean();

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

    const workers = rawWorkers.map((w) => {
      const prefs = w.preferences || {};
      const wp = w.workerProfile || {};
      const isPrivate = Boolean(prefs.privacyMode);
      const canWhatsApp = !isPrivate && prefs.allowDirectWhatsApp !== false;
      const canEmail = Boolean(w.email) && !isPrivate && prefs.allowDirectEmail !== false;
      const sc = computePerformanceScorecard(w, appsByWorker[String(w._id)] || []);
      const isAvail = Boolean(w.isAvailableNow || wp.isAvailableNow || wp.availableToday);
      const relScore = computeWorkerReliabilityScore(wp);

      return {
        ...w,
        isAvailableNow: isAvail,
        city: w.city || wp.city || '',
        pincode: w.pincode || wp.pincode || '',
        phone: canWhatsApp ? w.phone : null,
        email: canEmail ? w.email : '',
        canWhatsApp,
        canEmail,
        reliabilityScore: relScore,
        endorsements: getNormalizedEndorsements(wp),
        rateCard: getEffectiveRateCard(wp),
        voiceIntroUrl: wp.voiceIntroUrl || '',
        workSamples: getEffectiveWorkSamples(wp),
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
      };
    });

    workers.sort((a, b) => {
      if (b.isAvailableNow !== a.isAvailableNow) return b.isAvailableNow ? 1 : -1;
      if (b.reliabilityScore !== a.reliabilityScore) return b.reliabilityScore - a.reliabilityScore;
      const tA = new Date(a.workerProfile?.availabilityUpdatedAt || a.createdAt || 0).getTime();
      const tB = new Date(b.workerProfile?.availabilityUpdatedAt || b.createdAt || 0).getTime();
      return tB - tA;
    });

    res.status(200).json({
      success: true,
      count: workers.length,
      data: workers,
    });
  } catch (err) {
    console.error('getNearbyWorkers error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching nearby workers.' });
  }
});

// =============================================================================
// @desc    Public Digital Work Pass endpoint (/worker/:id)
// @route   GET /api/workers/public/:id
// @access  Public
// =============================================================================
router.get('/public/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID.' });
    }

    const worker = await User.findOne({ _id: id, role: 'worker', status: 'active' })
      .select(
        'name phone email bio avatarUrl city pincode isAvailableNow location locationLabel preferences workerProfile createdAt updatedAt'
      )
      .lean();

    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker Digital Work Pass not found.' });
    }

    res.status(200).json({
      success: true,
      data: buildPublicWorkerPass(worker),
    });
  } catch (err) {
    console.error('getPublicWorkerPass error:', err);
    res.status(500).json({ success: false, message: 'Server error loading worker profile.' });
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

// =============================================================================
// @desc    Verify a worker's proof-of-work sample (Employer or Admin)
// @route   PATCH /api/workers/:workerId/work-samples/:sampleId/verify
// @access  Private — Employer or Admin
// =============================================================================
router.patch(
  '/:workerId/work-samples/:sampleId/verify',
  protect,
  authorize('employer', 'admin'),
  async (req, res) => {
    try {
      const { workerId, sampleId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(workerId) || !mongoose.Types.ObjectId.isValid(sampleId)) {
        return res.status(400).json({ success: false, message: 'Invalid worker or sample ID.' });
      }

      const worker = await User.findOne({ _id: workerId, role: 'worker' });
      if (!worker) {
        return res.status(404).json({ success: false, message: 'Worker not found.' });
      }

      const samples = worker.workerProfile?.workSamples || [];
      const sample = samples.find((s) => String(s._id) === String(sampleId));
      if (!sample) {
        return res.status(404).json({ success: false, message: 'Work sample not found.' });
      }

      sample.verifiedByEmployer = true;
      sample.verifiedBy = req.user._id;
      sample.verifiedAt = new Date();
      worker.workerProfile.reliabilityScore = computeWorkerReliabilityScore(worker.workerProfile);
      worker.markModified('workerProfile');
      await worker.save();

      res.status(200).json({
        success: true,
        message: 'Work sample marked as verified!',
        sample,
        reliabilityScore: worker.workerProfile.reliabilityScore,
        workSamples: worker.workerProfile.workSamples,
      });
    } catch (err) {
      console.error('verifyWorkSample error:', err);
      res.status(500).json({ success: false, message: 'Server error verifying work sample.' });
    }
  }
);

// =============================================================================
// @desc    1-tap Employer endorsement (onTime, cleanWork, fairPricing, repeatHires)
// @route   POST /api/workers/:workerId/endorse
// @access  Private — Employer or Admin
// =============================================================================
router.post('/:workerId/endorse', protect, authorize('employer', 'admin'), async (req, res) => {
  try {
    const { workerId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(workerId)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID.' });
    }

    const worker = await User.findOne({ _id: workerId, role: 'worker', status: 'active' });
    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker not found.' });
    }
    if (!worker.workerProfile) worker.workerProfile = {};
    if (!worker.workerProfile.endorsements) worker.workerProfile.endorsements = {};

    const keysToIncrement = new Set();
    if (Array.isArray(req.body.tags)) {
      for (const tag of req.body.tags) {
        if (ENDORSEMENT_KEYS.includes(tag)) keysToIncrement.add(tag);
      }
    }
    if (typeof req.body.tag === 'string' && ENDORSEMENT_KEYS.includes(req.body.tag)) {
      keysToIncrement.add(req.body.tag);
    }
    for (const key of ENDORSEMENT_KEYS) {
      if (req.body[key] === true || req.body[key] === 1) {
        keysToIncrement.add(key);
      }
    }

    if (keysToIncrement.size === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one endorsement: onTime, cleanWork, fairPricing, or repeatHires.',
      });
    }

    for (const key of keysToIncrement) {
      worker.workerProfile.endorsements[key] =
        (Number(worker.workerProfile.endorsements[key]) || 0) + 1;
    }

    worker.workerProfile.reliabilityScore = computeWorkerReliabilityScore(worker.workerProfile);
    worker.markModified('workerProfile');
    await worker.save();

    res.status(200).json({
      success: true,
      message: 'Endorsement recorded and Reliability Score updated!',
      endorsements: getNormalizedEndorsements(worker.workerProfile),
      reliabilityScore: worker.workerProfile.reliabilityScore,
    });
  } catch (err) {
    console.error('endorseWorker error:', err);
    res.status(500).json({ success: false, message: 'Server error recording endorsement.' });
  }
});

module.exports = router;
