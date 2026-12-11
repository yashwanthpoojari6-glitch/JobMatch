const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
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
const {
  isTargetPrivate,
  canViewPrivateUser,
  getFollowStatus,
} = require('../utils/privacyHelpers');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const { hasActiveSafetyReport } = require('../utils/safetyHelpers');
const { isProfileCompleteForLoyalty, awardLoyaltyPoints } = require('../utils/loyaltyHelpers');
const {
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  PREFERRED_SHIFT_TIMES,
  PUBLIC_GENDERS,
  inferCategoryGroup,
  getGroupMatchRegex,
  getPublicGender,
} = require('../utils/tradeCategories');
const User = require('../models/User');
const Application = require('../models/Application');
const UrgentShift = require('../models/UrgentShift');
const JobPost = require('../models/JobPost');
const { computeCandidateMatchForEmployer } = require('../utils/matchScore');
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
      preferredWorkFormats,
      preferredShiftTime,
      categoryGroup,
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
    if (preferredWorkFormats !== undefined) {
      const list = Array.isArray(preferredWorkFormats) ? preferredWorkFormats : [];
      user.workerProfile.preferredWorkFormats = Array.from(
        new Set(list.filter((fmt) => WORK_FORMATS.includes(fmt)))
      );
    }
    if (preferredShiftTime !== undefined && PREFERRED_SHIFT_TIMES.includes(preferredShiftTime)) {
      user.workerProfile.preferredShiftTime = preferredShiftTime;
    }
    if (categoryGroup !== undefined && CATEGORY_GROUP_IDS.includes(categoryGroup)) {
      user.workerProfile.categoryGroup = categoryGroup;
    } else if (user.workerProfile.localTrades?.length > 0 && (!user.workerProfile.categoryGroup || user.workerProfile.categoryGroup === 'other')) {
      user.workerProfile.categoryGroup = inferCategoryGroup(user.workerProfile.localTrades[0]);
    }
    user.workerProfile.reliabilityScore = computeWorkerReliabilityScore(user.workerProfile);

    user.markModified('workerProfile');
    await user.save();

    if (isProfileCompleteForLoyalty(user)) {
      const award = await awardLoyaltyPoints({
        userId: user._id,
        points: 50,
        reason: 'Completed Worker Profile setup',
        eventKey: 'profile_complete',
      });
      if (award) {
        user.loyaltyPoints = award.loyaltyPoints;
        user.pointsHistory = award.pointsHistory;
      }
    }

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

    const rawHourly = Number(req.body.hourlyRate);
    const rawDaily = Number(req.body.dailyRate);
    const rawExp = Number(req.body.experienceYears);
    if (
      (req.body.hourlyRate !== undefined && (!Number.isFinite(rawHourly) || rawHourly < 0)) ||
      (req.body.dailyRate !== undefined && (!Number.isFinite(rawDaily) || rawDaily < 0)) ||
      (req.body.experienceYears !== undefined && (!Number.isFinite(rawExp) || rawExp < 0))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Rates and experience years must be non-negative numbers.',
      });
    }

    const hourlyRate = Math.max(0, Number.isFinite(rawHourly) ? rawHourly : 0);
    const dailyRate = Math.max(0, Number.isFinite(rawDaily) ? rawDaily : 0);
    const experienceYears = Math.min(60, Math.max(0, Number.isFinite(rawExp) ? rawExp : 0));
    const primaryTrade =
      typeof req.body.primaryTrade === 'string' ? req.body.primaryTrade.trim() : '';
    const secondaryTrades = cleanStringList(req.body.secondaryTrades).filter(
      (t) => t.toLowerCase() !== primaryTrade.toLowerCase()
    );
    const rateNegotiable =
      typeof req.body.rateNegotiable === 'boolean' ? req.body.rateNegotiable : true;

    // Sync root fields + workerProfile + workerProfile.rateCard
    user.hourlyRate = hourlyRate;
    user.dailyRate = dailyRate;
    user.experienceYears = experienceYears;
    user.primaryTrade = primaryTrade;
    user.secondaryTrades = secondaryTrades;
    user.rateNegotiable = rateNegotiable;
    if (primaryTrade) user.tradeCategory = primaryTrade;

    user.workerProfile.hourlyRate = hourlyRate;
    user.workerProfile.dailyRate = dailyRate;
    user.workerProfile.primaryTrade = primaryTrade;
    user.workerProfile.secondaryTrades = secondaryTrades;
    user.workerProfile.rateNegotiable = rateNegotiable;
    user.workerProfile.rateCard = {
      hourlyRate,
      dailyRate,
      experienceYears,
      primaryTrade,
      secondaryTrades,
      rateNegotiable,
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

    if (isProfileCompleteForLoyalty(user)) {
      const award = await awardLoyaltyPoints({
        userId: user._id,
        points: 50,
        reason: 'Completed Worker Profile setup',
        eventKey: 'profile_complete',
      });
      if (award) {
        user.loyaltyPoints = award.loyaltyPoints;
        user.pointsHistory = award.pointsHistory;
      }
    }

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
router.post('/voice-intro', protect, authorize('worker'), uploadLimiter, handleVoiceIntroUpload, async (req, res) => {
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
      folder: 'jobmatch/voice',
      resourceType: 'video',
      isAudio: true,
    });

    const durationSec = Math.min(
      60,
      Math.max(0, Math.round(Number(req.body?.duration || req.body?.voiceIntroDuration) || 0))
    );

    const previousUrl = user.voiceIntroUrl || user.workerProfile.voiceIntroUrl;
    user.voiceIntroUrl = uploaded.secureUrl;
    user.voiceIntroDuration = durationSec;
    user.workerProfile.voiceIntroUrl = uploaded.secureUrl;
    user.workerProfile.voiceIntroDuration = durationSec;
    user.markModified('workerProfile');
    await user.save();

    if (previousUrl && previousUrl !== uploaded.secureUrl) {
      deleteFromCloudinaryByUrl(previousUrl);
    }

    res.status(200).json({
      success: true,
      message: 'Voice intro uploaded successfully!',
      voiceIntroUrl: uploaded.secureUrl,
      voiceIntroDuration: durationSec,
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

    const previousUrl = user.voiceIntroUrl || user.workerProfile.voiceIntroUrl;
    user.voiceIntroUrl = '';
    user.voiceIntroDuration = 0;
    user.workerProfile.voiceIntroUrl = '';
    user.workerProfile.voiceIntroDuration = 0;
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
router.post('/work-samples', protect, authorize('worker'), uploadLimiter, handleWorkSampleUpload, async (req, res) => {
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
    const {
      trade,
      skill,
      track,
      city,
      pincode,
      availableOnly,
      lat,
      lng,
      radiusKm,
      limit,
      categoryGroup,
      workFormat,
      preferredShiftTime,
      gender,
      sort,
      sortBy,
    } = req.query;
    const isBestMatchSort = sort === 'best_match' || sortBy === 'best_match';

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
          { tradeCategory: { $regex: regex } },
          { name: { $regex: regex } },
        ],
      });
    }

    if (categoryGroup && CATEGORY_GROUP_IDS.includes(categoryGroup) && categoryGroup !== 'other') {
      const groupRegex = getGroupMatchRegex(categoryGroup);
      const groupOr = [{ 'workerProfile.categoryGroup': categoryGroup }];
      if (groupRegex) {
        groupOr.push(
          { tradeCategory: { $regex: groupRegex } },
          { 'workerProfile.rateCard.primaryTrade': { $regex: groupRegex } },
          { 'workerProfile.localTrades': { $regex: groupRegex } },
          { 'workerProfile.skills': { $regex: groupRegex } }
        );
      }
      andConditions.push({ $or: groupOr });
    }

    if (workFormat && WORK_FORMATS.includes(workFormat)) {
      andConditions.push({ 'workerProfile.preferredWorkFormats': workFormat });
    }

    if (preferredShiftTime && PREFERRED_SHIFT_TIMES.includes(preferredShiftTime) && preferredShiftTime !== 'any') {
      andConditions.push({ 'workerProfile.preferredShiftTime': preferredShiftTime });
    }

    if (gender && PUBLIC_GENDERS.includes(gender)) {
      andConditions.push({ gender });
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
        'name role gender phone email bio avatarUrl city pincode isAvailableNow isPrivate isPrivateAccount dmPrivacy followers followRequests followRequestsReceived location locationLabel preferences workerProfile performanceStats loyaltyPoints hasEShramCard createdAt'
      )
      .limit(limitNum)
      .lean();

    const workerIds = rawWorkers.map((w) => w._id);
    const [completedApps, employerOpenJobs] = await Promise.all([
      workerIds.length
        ? Application.find({ worker: { $in: workerIds }, status: 'completed' })
            .select('worker status employerRating')
            .lean()
        : [],
      req.user.role === 'employer'
        ? JobPost.find({ employer: req.user._id, status: 'open', flagged: false })
            .select('title requiredSkill categoryGroup workFormat workMode comfortPreference location city')
            .sort({ createdAt: -1 })
            .limit(10)
            .lean()
        : [],
    ]);
    const appsByWorker = {};
    for (const app of completedApps) {
      const k = String(app.worker);
      if (!appsByWorker[k]) appsByWorker[k] = [];
      appsByWorker[k].push(app);
    }

    const workers = rawWorkers.map((w) => {
      const prefs = w.preferences || {};
      const wp = w.workerProfile || {};
      const isAvail = Boolean(w.isAvailableNow || wp.isAvailableNow || wp.availableToday);
      const isPrivAccount = isTargetPrivate(w);
      const canView = canViewPrivateUser(req.user, w);
      const followStatus = getFollowStatus(req.user, w);
      const followersCount = Array.isArray(w.followers) ? w.followers.length : 0;

      if (!canView) {
        return {
          _id: w._id,
          name: w.name,
          role: 'worker',
          gender: null,
          avatarUrl: w.avatarUrl || '',
          isAvailableNow: isAvail,
          isPrivate: true,
          isPrivateAccount: true,
          isLocked: true,
          canViewDetails: false,
          canMessage: false,
          followStatus,
          followersCount,
          city: '',
          pincode: '',
          location: null,
          locationLabel: '',
          phone: null,
          email: '',
          canWhatsApp: false,
          canEmail: false,
          reliabilityScore: null,
          endorsements: null,
          rateCard: null,
          voiceIntroUrl: '',
          voiceIntroDuration: 0,
          workSamples: [],
          workerProfile: {
            workerType: wp.workerType || 'local',
            isVerifiedWorker: Boolean(wp.isVerifiedWorker),
            localTrades: [],
            skills: [],
            workPhotos: [],
            workSamples: [],
          },
          performanceScore: null,
          performanceTier: 'Private',
          loyaltyPoints: 0,
          matchMeta: null,
          createdAt: w.createdAt,
        };
      }

      const hideContact = Boolean(prefs.privacyMode);
      const canWhatsApp = !hideContact && prefs.allowDirectWhatsApp !== false;
      const canEmail = Boolean(w.email) && !hideContact && prefs.allowDirectEmail !== false;
      const canMessage =
        req.user.role === 'admin' ||
        (w.dmPrivacy || 'public') === 'public' ||
        followStatus === 'following';
      const sc = computePerformanceScorecard(w, appsByWorker[String(w._id)] || []);
      const relScore = computeWorkerReliabilityScore(wp);

      const effectiveRc = getEffectiveRateCard(wp, w);

      const baseWorker = {
        ...w,
        role: w.role || 'worker',
        gender: getPublicGender(w),
        isAvailableNow: isAvail,
        isPrivate: isPrivAccount,
        isPrivateAccount: isPrivAccount,
        isLocked: false,
        canViewDetails: true,
        canMessage,
        followStatus,
        followersCount,
        city: w.city || wp.city || '',
        pincode: w.pincode || wp.pincode || '',
        phone: canWhatsApp ? w.phone : null,
        email: canEmail ? w.email : '',
        canWhatsApp,
        canEmail,
        reliabilityScore: relScore,
        endorsements: getNormalizedEndorsements(wp),
        rateCard: effectiveRc,
        dailyRate: effectiveRc.dailyRate,
        hourlyRate: effectiveRc.hourlyRate,
        experienceYears: effectiveRc.experienceYears,
        primaryTrade: effectiveRc.primaryTrade,
        rateNegotiable: effectiveRc.rateNegotiable,
        preferredWorkFormats: Array.isArray(wp.preferredWorkFormats) ? wp.preferredWorkFormats : [],
        preferredShiftTime: wp.preferredShiftTime || 'any',
        categoryGroup: wp.categoryGroup || inferCategoryGroup(effectiveRc.primaryTrade || wp.localTrades?.[0]),
        voiceIntroUrl: w.voiceIntroUrl || wp.voiceIntroUrl || '',
        voiceIntroDuration: Number(w.voiceIntroDuration || wp.voiceIntroDuration || 0),
        workSamples: getEffectiveWorkSamples(wp),
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
        loyaltyPoints: Number(w.loyaltyPoints || 0),
        performanceStats: {
          avgRating: Number(w.performanceStats?.avgRating || 0),
          reviewCount: Number(w.performanceStats?.reviewCount || 0),
        },
      };

      return {
        ...baseWorker,
        matchMeta:
          req.user.role === 'employer'
            ? computeCandidateMatchForEmployer(baseWorker, req.user, employerOpenJobs)
            : null,
      };
    });

    if (isBestMatchSort) {
      workers.sort((a, b) => {
        const diff = (b.matchMeta?.score ?? -1) - (a.matchMeta?.score ?? -1);
        if (diff !== 0) return diff;
        if (b.isAvailableNow !== a.isAvailableNow) return b.isAvailableNow ? 1 : -1;
        const relB = typeof b.reliabilityScore === 'number' ? b.reliabilityScore : -1;
        const relA = typeof a.reliabilityScore === 'number' ? a.reliabilityScore : -1;
        return relB - relA;
      });
    } else {
      workers.sort((a, b) => {
        if (b.isAvailableNow !== a.isAvailableNow) return b.isAvailableNow ? 1 : -1;
        const relB = typeof b.reliabilityScore === 'number' ? b.reliabilityScore : -1;
        const relA = typeof a.reliabilityScore === 'number' ? a.reliabilityScore : -1;
        if (relB !== relA) return relB - relA;
        const tA = new Date(a.workerProfile?.availabilityUpdatedAt || a.createdAt || 0).getTime();
        const tB = new Date(b.workerProfile?.availabilityUpdatedAt || b.createdAt || 0).getTime();
        return tB - tA;
      });
    }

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
// @desc    Public Digital Work Pass endpoint (/worker/:id) — respects isPrivate
// @route   GET /api/workers/public/:id
// @access  Public (optionally authenticated via Bearer token)
// =============================================================================
router.get('/public/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID.' });
    }

    let optionalViewer = null;
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        if (decoded?.id) {
          optionalViewer = await User.findById(decoded.id)
            .select('_id role following followRequestsSent')
            .lean();
        }
      } catch {
        optionalViewer = null;
      }
    }

    const worker = await User.findOne({ _id: id, role: 'worker', status: 'active' })
      .select(
        'name role phone email bio avatarUrl city pincode isAvailableNow isPrivate isPrivateAccount isPhoneVerified hasEShramCard dailyRate hourlyRate experienceYears primaryTrade secondaryTrades rateNegotiable completedJobsCount voiceIntroUrl voiceIntroDuration followers following followRequests followRequestsReceived location locationLabel preferences workerProfile createdAt updatedAt'
      )
      .lean();

    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker Digital Work Pass not found.' });
    }

    if (isTargetPrivate(worker) && !canViewPrivateUser(optionalViewer, worker)) {
      return res.status(200).json({
        success: true,
        isLocked: true,
        data: {
          _id: worker._id,
          name: worker.name,
          role: 'worker',
          avatarUrl: worker.avatarUrl || '',
          avatar: worker.avatarUrl || '',
          isPrivate: true,
          isPrivateAccount: true,
          isLocked: true,
          canViewDetails: false,
          canMessage: false,
          followStatus: getFollowStatus(optionalViewer, worker),
          followersCount: Array.isArray(worker.followers) ? worker.followers.length : 0,
          followingCount: Array.isArray(worker.following) ? worker.following.length : 0,
          isAvailableNow: Boolean(worker.isAvailableNow || worker.workerProfile?.isAvailableNow),
          isPhoneVerified: false,
          hasEShramCard: false,
          phone: null,
          email: '',
          canWhatsApp: false,
          canEmail: false,
          rateCard: null,
          voiceIntroUrl: '',
          voiceIntroDuration: 0,
          workSamples: [],
          workPhotos: [],
          endorsements: null,
          reliabilityScore: null,
        },
      });
    }

    const [completedAppsCount, completedShiftsAcceptedCount] = await Promise.all([
      Application.countDocuments({ worker: worker._id, status: 'completed' }),
      UrgentShift.countDocuments({
        acceptedBy: worker._id,
        status: { $in: ['accepted', 'completed'] },
      }),
    ]);

    res.status(200).json({
      success: true,
      isLocked: false,
      data: {
        ...buildPublicWorkerPass(worker, {
          completedJobsCount: completedAppsCount + completedShiftsAcceptedCount,
        }),
        isPrivate: isTargetPrivate(worker),
        isLocked: false,
        canViewDetails: true,
        followStatus: getFollowStatus(optionalViewer, worker),
        followersCount: Array.isArray(worker.followers) ? worker.followers.length : 0,
        followingCount: Array.isArray(worker.following) ? worker.following.length : 0,
      },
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
    const { trade, skill, track, lat, lng, radiusKm, limit, sort, sortBy } = req.query;
    const isBestMatchSort = sort === 'best_match' || sortBy === 'best_match';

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
    const [completedApps, employerOpenJobs] = await Promise.all([
      workerIds.length
        ? Application.find({ worker: { $in: workerIds }, status: 'completed' })
            .select('worker status employerRating')
            .lean()
        : [],
      req.user.role === 'employer'
        ? JobPost.find({ employer: req.user._id, status: 'open', flagged: false })
            .select('title requiredSkill categoryGroup workFormat workMode comfortPreference location city')
            .sort({ createdAt: -1 })
            .limit(10)
            .lean()
        : [],
    ]);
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
      const baseWorker = {
        ...w,
        phone: canWhatsApp ? w.phone : null,
        email: canEmail ? w.email : '',
        canWhatsApp,
        canEmail,
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
        loyaltyPoints: Number(w.loyaltyPoints || 0),
        performanceStats: {
          avgRating: Number(w.performanceStats?.avgRating || 0),
          reviewCount: Number(w.performanceStats?.reviewCount || 0),
        },
      };
      return {
        ...baseWorker,
        matchMeta:
          req.user.role === 'employer'
            ? computeCandidateMatchForEmployer(baseWorker, req.user, employerOpenJobs)
            : null,
      };
    });

    if (isBestMatchSort) {
      workers.sort((a, b) => (b.matchMeta?.score ?? -1) - (a.matchMeta?.score ?? -1));
    }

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
router.post('/portfolio-photos', protect, authorize('worker'), uploadLimiter, handleSingleUpload('photo'), async (req, res) => {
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
router.post('/id-verification', protect, authorize('worker'), uploadLimiter, handleSingleUpload('document'), async (req, res) => {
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

    // Anti-Retaliation Guard
    if (req.user.role === 'employer') {
      const hasReport = await hasActiveSafetyReport(worker._id, req.user._id);
      if (hasReport) {
        return res.status(403).json({
          success: false,
          message:
            'Action blocked by Two-Way Safety Anti-Retaliation Lock while a safety report is under review.',
        });
      }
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

    const senderName = req.user.role === 'admin' ? 'Admin' : req.user.name;
    await createAndEmitNotification({
      io: req.app.get('io'),
      recipientId: worker._id,
      senderUser: req.user,
      type: 'endorsement',
      message: `${senderName} endorsed your work`,
      referenceId: String(worker._id),
    });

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
