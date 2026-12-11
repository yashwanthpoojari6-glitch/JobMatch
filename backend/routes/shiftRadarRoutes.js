const mongoose = require('mongoose');
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const User = require('../models/User');
const UrgentShift = require('../models/UrgentShift');
const JobPost = require('../models/JobPost');
const { computeJobMatchForUser, computeCandidateMatchForEmployer } = require('../utils/matchScore');
const { serializeUser } = require('../utils/profileHelpers');
const {
  haversineDistanceKm,
  computeWorkerReliabilityScore,
  getEffectiveRateCard,
} = require('../utils/workerHelpers');
const {
  isTargetPrivate,
  canViewPrivateUser,
  getFollowStatus,
} = require('../utils/privacyHelpers');
const {
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  WORK_MODES,
  PREFERRED_SHIFT_TIMES,
  COMFORT_PREFERENCES,
  EMPLOYER_HOUSEHOLD_TYPES,
  PUBLIC_GENDERS,
  inferCategoryGroup,
  getGroupMatchRegex,
  sanitizeComfortPreference,
  getPublicGender,
} = require('../utils/tradeCategories');
const { maskJobAddressForViewer } = require('../utils/safetyHelpers');
const {
  createInitialShiftHandshake,
  ensureHandshakePins,
  serializeShiftHandshake,
} = require('../utils/handshakeHelpers');

function hasValidCoordinates(lng, lat) {
  const numLng = Number(lng);
  const numLat = Number(lat);
  if (!Number.isFinite(numLng) || !Number.isFinite(numLat)) return false;
  if (numLng === 0 && numLat === 0) return false;
  return numLng >= -180 && numLng <= 180 && numLat >= -90 && numLat <= 90;
}

// =============================================================================
// @desc    Worker toggles live "Available Now" radar status & syncs GPS/area
// @route   PATCH /api/radar/availability
// @access  Private — Worker only
// =============================================================================
router.patch('/availability', protect, authorize('worker'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }
    if (!user.workerProfile) user.workerProfile = {};

    const {
      isAvailableNow,
      lng,
      lat,
      city,
      pincode,
      tradeCategory,
      locationLabel,
      preferredWorkFormats,
      preferredShiftTime,
    } = req.body;
    const nextAvailable =
      typeof isAvailableNow === 'boolean' ? isAvailableNow : !user.isAvailableNow;

    user.isAvailableNow = nextAvailable;
    user.workerProfile.isAvailableNow = nextAvailable;
    user.workerProfile.availableToday = nextAvailable;
    user.lastAvailableAt = new Date();
    user.workerProfile.availabilityUpdatedAt = user.lastAvailableAt;

    if (locationLabel !== undefined && String(locationLabel).trim()) {
      user.locationLabel = String(locationLabel).trim().slice(0, 120);
    }

    if (city !== undefined) {
      const cleanCity = String(city || '').trim().toLowerCase();
      user.city = cleanCity;
      user.workerProfile.city = cleanCity;
      if (cleanCity && !user.locationLabel) {
        user.locationLabel = String(city).trim();
      }
    }

    if (pincode !== undefined) {
      const cleanPin = String(pincode || '').trim().slice(0, 10);
      user.pincode = cleanPin;
      user.workerProfile.pincode = cleanPin;
    }

    if (tradeCategory !== undefined) {
      const cleanTrade = String(tradeCategory || '').trim() || 'General';
      user.tradeCategory = cleanTrade;
      if (!user.workerProfile.rateCard) user.workerProfile.rateCard = {};
      user.workerProfile.rateCard.primaryTrade = cleanTrade;
      user.workerProfile.categoryGroup = inferCategoryGroup(cleanTrade);
      if (
        cleanTrade !== 'General' &&
        !user.workerProfile.localTrades?.some(
          (t) => t.toLowerCase() === cleanTrade.toLowerCase()
        )
      ) {
        user.workerProfile.localTrades = [cleanTrade, ...(user.workerProfile.localTrades || [])];
      }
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

    if (hasValidCoordinates(lng, lat)) {
      user.location = {
        type: 'Point',
        coordinates: [Number(lng), Number(lat)],
      };
    }

    user.markModified('workerProfile');
    await user.save();

    const effectiveCity = user.city || user.workerProfile.city || '';
    const effectivePin = user.pincode || user.workerProfile.pincode || '';

    const syncRooms = req.app.get('syncWorkerRadarRooms');
    if (syncRooms) {
      syncRooms(user._id, {
        isAvailableNow: nextAvailable,
        city: effectiveCity,
        pincode: effectivePin,
      });
    }

    const io = req.app.get('io');
    if (io) {
      const radarPayload = {
        workerId: String(user._id),
        name: user.name,
        avatarUrl: user.avatarUrl || '',
        isAvailableNow: nextAvailable,
        lastAvailableAt: user.lastAvailableAt,
        tradeCategory:
          user.tradeCategory || user.workerProfile.rateCard?.primaryTrade || 'General',
        city: effectiveCity,
        pincode: effectivePin,
        location: user.location || null,
        reliabilityScore: computeWorkerReliabilityScore(user.workerProfile),
        rateCard: getEffectiveRateCard(user.workerProfile),
        preferredWorkFormats: Array.isArray(user.workerProfile.preferredWorkFormats)
          ? user.workerProfile.preferredWorkFormats
          : [],
        preferredShiftTime: user.workerProfile.preferredShiftTime || 'any',
        categoryGroup: user.workerProfile.categoryGroup || 'other',
      };

      if (effectiveCity) {
        io.to(`employer_radar:${effectiveCity}`).emit('worker_radar_update', radarPayload);
      }
      io.emit('worker_radar_update', radarPayload);
    }

    return res.status(200).json({
      success: true,
      message: nextAvailable
        ? 'Live Shift Radar ON — You are visible to nearby employers.'
        : 'Live Shift Radar OFF.',
      isAvailableNow: nextAvailable,
      lastAvailableAt: user.lastAvailableAt,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('radar availability error:', err);
    return res.status(500).json({ success: false, message: 'Server error updating radar status.' });
  }
});

// =============================================================================
// @desc    Employer fetches currently available workers nearby ($near or city/pincode)
// @route   GET /api/radar/nearby-workers
// @access  Private — Employer or Admin
// =============================================================================
router.get('/nearby-workers', protect, authorize('employer', 'admin'), async (req, res) => {
  try {
    const {
      lng,
      lat,
      radiusKm,
      tradeCategory,
      trade,
      city,
      pincode,
      categoryGroup,
      workFormat,
      preferredShiftTime,
      gender,
      sort,
      sortBy,
    } = req.query;
    const isBestMatchSort = sort === 'best_match' || sortBy === 'best_match';
    const useGeo = hasValidCoordinates(lng, lat);
    const maxRadiusKm = Math.min(50, Math.max(1, parseFloat(radiusKm) || 10));

    const filter = {
      role: 'worker',
      status: 'active',
      $or: [{ isAvailableNow: true }, { 'workerProfile.isAvailableNow': true }],
    };

    const andClauses = [];

    const effectiveTrade = (
      tradeCategory && tradeCategory.trim() && tradeCategory.trim() !== 'All'
        ? tradeCategory
        : trade || ''
    ).trim();
    if (effectiveTrade && effectiveTrade !== 'All') {
      const regex = new RegExp(effectiveTrade, 'i');
      andClauses.push({
        $or: [
          { tradeCategory: { $regex: regex } },
          { 'workerProfile.rateCard.primaryTrade': { $regex: regex } },
          { 'workerProfile.localTrades': { $regex: regex } },
          { 'workerProfile.skills': { $regex: regex } },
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
      andClauses.push({ $or: groupOr });
    }

    if (workFormat && WORK_FORMATS.includes(workFormat)) {
      andClauses.push({ 'workerProfile.preferredWorkFormats': workFormat });
    }

    if (preferredShiftTime && PREFERRED_SHIFT_TIMES.includes(preferredShiftTime) && preferredShiftTime !== 'any') {
      andClauses.push({ 'workerProfile.preferredShiftTime': preferredShiftTime });
    }

    if (gender && PUBLIC_GENDERS.includes(gender)) {
      andClauses.push({ gender });
    }

    if (useGeo) {
      filter.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: maxRadiusKm * 1000,
        },
      };
    } else {
      if (city && city.trim()) {
        const cleanCity = city.trim().toLowerCase();
        const cityRegex = new RegExp(cleanCity, 'i');
        andClauses.push({
          $or: [
            { city: { $regex: cityRegex } },
            { 'workerProfile.city': { $regex: cityRegex } },
            { locationLabel: { $regex: cityRegex } },
          ],
        });
      }
      if (pincode && pincode.trim()) {
        const pinRegex = new RegExp(`^${pincode.trim()}`);
        andClauses.push({
          $or: [{ pincode: { $regex: pinRegex } }, { 'workerProfile.pincode': { $regex: pinRegex } }],
        });
      }
    }

    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    let query = User.find(filter).select(
      'name role gender phone avatarUrl city pincode isAvailableNow lastAvailableAt tradeCategory isPrivate isPrivateAccount dmPrivacy followers followRequests followRequestsReceived location locationLabel preferences workerProfile performanceStats loyaltyPoints hasEShramCard createdAt'
    );

    if (!useGeo) {
      query = query.sort({ lastAvailableAt: -1, 'workerProfile.availabilityUpdatedAt': -1 });
    }

    const [rawWorkers, employerOpenJobs] = await Promise.all([
      query.limit(60).lean(),
      req.user.role === 'employer'
        ? JobPost.find({ employer: req.user._id, status: 'open', flagged: false })
            .select('title requiredSkill categoryGroup workFormat workMode comfortPreference location city')
            .sort({ createdAt: -1 })
            .limit(10)
            .lean()
        : [],
    ]);
    const originCoords = useGeo ? [parseFloat(lng), parseFloat(lat)] : null;

    const data = rawWorkers.map((w) => {
      const wp = w.workerProfile || {};
      const prefs = w.preferences || {};
      const isPrivAccount = isTargetPrivate(w);
      const canView = canViewPrivateUser(req.user, w);
      const followStatus = getFollowStatus(req.user, w);

      if (!canView) {
        return {
          _id: w._id,
          name: w.name,
          role: w.role || 'worker',
          gender: null,
          avatarUrl: w.avatarUrl || '',
          phone: null,
          canWhatsApp: false,
          canMessage: false,
          isPrivate: true,
          isPrivateAccount: true,
          isLocked: true,
          canViewDetails: false,
          followStatus,
          isAvailableNow: Boolean(w.isAvailableNow || wp.isAvailableNow),
          lastAvailableAt: w.lastAvailableAt || wp.availabilityUpdatedAt || w.createdAt,
          tradeCategory: w.tradeCategory || wp.rateCard?.primaryTrade || wp.localTrades?.[0] || 'General',
          city: '',
          pincode: '',
          location: null,
          distanceKm: null,
          isVerifiedWorker: Boolean(wp.isVerifiedWorker),
          reliabilityScore: null,
          rateCard: null,
          voiceIntroUrl: '',
          voiceIntroDuration: 0,
          localTrades: [],
          performanceStats: { avgRating: 0, reviewCount: 0 },
          matchMeta: null,
        };
      }

      const hideContact = Boolean(prefs.privacyMode);
      const canWhatsApp = !hideContact && prefs.allowDirectWhatsApp !== false;
      const canMessage =
        req.user.role === 'admin' ||
        (w.dmPrivacy || 'public') === 'public' ||
        followStatus === 'following';
      const distKm = originCoords
        ? haversineDistanceKm(originCoords, w.location?.coordinates)
        : null;

      const effectiveRc = getEffectiveRateCard(wp, w);

      const baseWorker = {
        _id: w._id,
        name: w.name,
        role: w.role || 'worker',
        gender: getPublicGender(w),
        avatarUrl: w.avatarUrl || '',
        phone: canWhatsApp ? w.phone : null,
        canWhatsApp,
        canMessage,
        isPrivate: isPrivAccount,
        isPrivateAccount: isPrivAccount,
        isLocked: false,
        canViewDetails: true,
        followStatus,
        isAvailableNow: Boolean(w.isAvailableNow || wp.isAvailableNow),
        lastAvailableAt: w.lastAvailableAt || wp.availabilityUpdatedAt || w.createdAt,
        tradeCategory: w.tradeCategory || effectiveRc.primaryTrade || wp.localTrades?.[0] || 'General',
        city: w.city || wp.city || w.locationLabel || '',
        pincode: w.pincode || wp.pincode || '',
        location: w.location || null,
        distanceKm: distKm !== null ? Number(distKm.toFixed(1)) : null,
        isVerifiedWorker: Boolean(wp.isVerifiedWorker),
        reliabilityScore: computeWorkerReliabilityScore(wp),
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
        localTrades: Array.isArray(wp.localTrades) ? wp.localTrades : [],
        performanceStats: {
          avgRating: Number(w.performanceStats?.avgRating || 0),
          reviewCount: Number(w.performanceStats?.reviewCount || 0),
        },
        loyaltyPoints: Number(w.loyaltyPoints || 0),
        hasEShramCard: Boolean(w.hasEShramCard),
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
      data.sort((a, b) => (b.matchMeta?.score ?? -1) - (a.matchMeta?.score ?? -1));
    }

    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    console.error('radar nearby-workers error:', err);
    return res.status(500).json({ success: false, message: 'Server error finding nearby workers.' });
  }
});

// =============================================================================
// @desc    Employer broadcasts an Urgent Shift alert to matching city/pincode rooms
// @route   POST /api/radar/urgent-shift
// @access  Private — Employer or Admin
// =============================================================================
router.post('/urgent-shift', protect, authorize('employer', 'admin'), async (req, res) => {
  try {
    const {
      title,
      tradeCategory,
      payAmount,
      payType,
      city,
      pincode,
      exactAddress,
      lng,
      lat,
      radiusKm,
      categoryGroup,
      workFormat,
      workMode,
      careerRestartFriendly,
      timeSlot,
      isInHomeJob,
      comfortPreference,
      pairFriendly,
    } = req.body;

    const cleanWorkMode = WORK_MODES.includes(workMode) ? workMode : 'on_site';
    const cleanCareerRestartFriendly = Boolean(careerRestartFriendly);

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Shift title is required.' });
    }
    if (!tradeCategory || !String(tradeCategory).trim()) {
      return res.status(400).json({ success: false, message: 'Trade category is required.' });
    }
    if (payAmount === undefined || Number(payAmount) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid pay amount is required.' });
    }
    if ((!city || !String(city).trim()) && cleanWorkMode !== 'remote') {
      return res.status(400).json({ success: false, message: 'City is required.' });
    }

    const cleanCity =
      city && String(city).trim() ? String(city).trim().toLowerCase() : 'remote';
    const cleanPincode = typeof pincode === 'string' ? pincode.trim().slice(0, 10) : '';
    const cleanExactAddress =
      cleanWorkMode === 'remote'
        ? ''
        : typeof exactAddress === 'string'
          ? exactAddress.trim().slice(0, 300)
          : '';
    const cleanPayType = ['hourly', 'daily', 'monthly', 'shift', 'fixed'].includes(payType) ? payType : 'daily';
    const cleanRadius = Math.min(100, Math.max(1, Number(radiusKm) || 10));
    const coords = hasValidCoordinates(lng, lat) ? [Number(lng), Number(lat)] : [0, 0];
    const cleanCategoryGroup = CATEGORY_GROUP_IDS.includes(categoryGroup)
      ? categoryGroup
      : inferCategoryGroup(tradeCategory);
    const cleanWorkFormat = WORK_FORMATS.includes(workFormat) ? workFormat : 'one_time';
    const cleanTimeSlot = typeof timeSlot === 'string' ? timeSlot.trim().slice(0, 100) : '';
    const cleanIsInHome = Boolean(isInHomeJob);
    const cleanComfort = sanitizeComfortPreference({
      comfortPreference,
      categoryGroup: cleanCategoryGroup,
      isInHomeJob: cleanIsInHome,
      jobType: 'local',
    });

    const shift = await UrgentShift.create({
      employerId: req.user._id,
      title: String(title).trim(),
      tradeCategory: String(tradeCategory).trim(),
      categoryGroup: cleanCategoryGroup,
      workFormat: cleanWorkFormat,
      workMode: cleanWorkMode,
      careerRestartFriendly: cleanCareerRestartFriendly,
      timeSlot: cleanTimeSlot,
      isInHomeJob: cleanIsInHome,
      comfortPreference: cleanComfort,
      pairFriendly: Boolean(pairFriendly),
      payAmount: Number(payAmount),
      payType: cleanPayType,
      city: cleanCity,
      pincode: cleanPincode,
      exactAddress: cleanExactAddress,
      location: { type: 'Point', coordinates: coords },
      radiusKm: cleanRadius,
      status: 'open',
    });

    const io = req.app.get('io');
    if (io) {
      const employerName =
        req.user.employerProfile?.companyName || req.user.name || 'Local Employer';
      const alertPayload = {
        shiftId: String(shift._id),
        title: shift.title,
        tradeCategory: shift.tradeCategory,
        requiredSkill: shift.tradeCategory,
        categoryGroup: shift.categoryGroup,
        workFormat: shift.workFormat,
        workMode: shift.workMode || 'on_site',
        careerRestartFriendly: Boolean(shift.careerRestartFriendly),
        timeSlot: shift.timeSlot,
        isInHomeJob: shift.isInHomeJob,
        comfortPreference: shift.comfortPreference,
        pairFriendly: Boolean(shift.pairFriendly),
        payAmount: shift.payAmount,
        payType: shift.payType,
        dailyWage: shift.payAmount,
        city: shift.city,
        pincode: shift.pincode,
        radiusKm: shift.radiusKm,
        location: shift.location,
        employerId: String(req.user._id),
        employerName: req.user.role === 'admin' ? 'Admin' : employerName,
        employerHouseholdType:
          req.user.role === 'employer'
            ? req.user.employerProfile?.employerHouseholdType || 'business'
            : '',
        contactPhone: req.user.role === 'admin' ? '' : (req.user.employerProfile?.defaultContactPhone || req.user.phone || ''),
        createdAt: shift.createdAt,
      };

      const targetRooms = [`city:${cleanCity}`];
      if (cleanPincode) targetRooms.push(`pincode:${cleanPincode}`);

      io.to(targetRooms).emit('urgent_shift_alert', alertPayload);
    }

    return res.status(201).json({
      success: true,
      message: `Urgent shift broadcasted to available workers in ${cleanCity}!`,
      shift,
    });
  } catch (err) {
    console.error('radar urgent-shift create error:', err);
    return res.status(500).json({ success: false, message: 'Server error broadcasting shift.' });
  }
});

// =============================================================================
// @desc    Worker atomically accepts an open Urgent Shift alert
// @route   POST /api/radar/urgent-shift/:shiftId/accept
// @access  Private — Worker only
// =============================================================================
router.post('/urgent-shift/:shiftId/accept', protect, authorize('worker'), async (req, res) => {
  try {
    const { shiftId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(shiftId)) {
      return res.status(400).json({ success: false, message: 'Invalid shift ID.' });
    }

    const initialHandshake = createInitialShiftHandshake();
    const updatedShift = await UrgentShift.findOneAndUpdate(
      { _id: shiftId, status: 'open' },
      { $set: { status: 'accepted', acceptedBy: req.user._id, shiftHandshake: initialHandshake } },
      { new: true }
    );

    if (!updatedShift) {
      return res.status(409).json({
        success: false,
        message: 'This urgent shift has already been claimed or closed.',
      });
    }

    const io = req.app.get('io');
    if (io) {
      const claimRooms = [];
      if (updatedShift.city) claimRooms.push(`city:${updatedShift.city}`);
      if (updatedShift.pincode) claimRooms.push(`pincode:${updatedShift.pincode}`);

      if (claimRooms.length > 0) {
        io.to(claimRooms).emit('urgent_shift_claimed', {
          shiftId: String(updatedShift._id),
          acceptedBy: String(req.user._id),
        });
      }

      const wp = req.user.workerProfile || {};
      io.to(`user:${String(updatedShift.employerId)}`).emit('urgent_shift_accepted', {
        shiftId: String(updatedShift._id),
        title: updatedShift.title,
        tradeCategory: updatedShift.tradeCategory,
        payAmount: updatedShift.payAmount,
        payType: updatedShift.payType,
        city: updatedShift.city,
        pincode: updatedShift.pincode,
        acceptedAt: new Date().toISOString(),
        shiftHandshake: serializeShiftHandshake(
          updatedShift.shiftHandshake,
          'employer',
          updatedShift.status
        ),
        worker: {
          _id: req.user._id,
          name: req.user.name,
          phone: req.user.phone,
          avatarUrl: req.user.avatarUrl || '',
          tradeCategory: req.user.tradeCategory || wp.rateCard?.primaryTrade || 'General',
          city: req.user.city || wp.city || '',
          pincode: req.user.pincode || wp.pincode || '',
          reliabilityScore: computeWorkerReliabilityScore(wp),
        },
      });
    }

    const unlockedShift = maskJobAddressForViewer(updatedShift, req.user, true);
    unlockedShift.shiftHandshake = serializeShiftHandshake(
      updatedShift.shiftHandshake,
      'worker',
      updatedShift.status
    );

    return res.status(200).json({
      success: true,
      message: 'Urgent shift accepted! The employer has received your details.',
      shift: unlockedShift,
    });
  } catch (err) {
    console.error('radar accept urgent-shift error:', err);
    return res.status(500).json({ success: false, message: 'Server error accepting urgent shift.' });
  }
});

// =============================================================================
// @desc    Worker fetches active open urgent shifts matching their city/pincode
// @route   GET /api/radar/active-shifts
// @access  Private — Worker only
// =============================================================================
router.get('/active-shifts', protect, authorize('worker'), async (req, res) => {
  try {
    const workerCity = String(req.user.city || req.user.workerProfile?.city || '')
      .trim()
      .toLowerCase();
    const workerPincode = String(req.user.pincode || req.user.workerProfile?.pincode || '').trim();

    const {
      comfortPreference,
      employerHouseholdType,
      minSafetyRating,
      pairFriendly,
      workMode,
      careerRestartFriendly,
      sort,
      sortBy,
    } = req.query;
    const isBestMatchSort = sort === 'best_match' || sortBy === 'best_match';

    const cleanWorkMode =
      workMode === 'wfh_all' || WORK_MODES.includes(workMode) ? workMode : '';
    const isRemoteQuery = cleanWorkMode === 'remote' || cleanWorkMode === 'wfh_all';

    if (!workerCity && !workerPincode && !isRemoteQuery) {
      return res.status(200).json({ success: true, shifts: [] });
    }

    const areaClauses = [];
    if (workerCity) areaClauses.push({ city: workerCity });
    if (workerPincode) areaClauses.push({ pincode: workerPincode });

    const shiftFilter = { status: 'open' };
    const andClauses = [];

    if (cleanWorkMode === 'remote') {
      shiftFilter.workMode = 'remote';
    } else if (cleanWorkMode === 'wfh_all') {
      if (areaClauses.length > 0) {
        andClauses.push({
          $or: [
            { workMode: 'remote' },
            { workMode: 'home_based', $or: areaClauses },
          ],
        });
      } else {
        shiftFilter.workMode = { $in: ['home_based', 'remote'] };
      }
    } else {
      if (areaClauses.length > 0) {
        andClauses.push({ $or: areaClauses });
      }
      if (cleanWorkMode === 'home_based') {
        shiftFilter.workMode = 'home_based';
      } else if (cleanWorkMode === 'on_site') {
        andClauses.push({
          $or: [
            { workMode: 'on_site' },
            { workMode: { $exists: false } },
            { workMode: null },
          ],
        });
      }
    }

    if (careerRestartFriendly === 'true') {
      shiftFilter.careerRestartFriendly = true;
    }
    if (pairFriendly === 'true') {
      shiftFilter.pairFriendly = true;
    }
    if (comfortPreference && COMFORT_PREFERENCES.includes(comfortPreference)) {
      if (comfortPreference === 'open_to_all') {
        andClauses.push({
          $or: [
            { comfortPreference: 'open_to_all' },
            { comfortPreference: { $exists: false } },
            { comfortPreference: null },
          ],
        });
      } else {
        shiftFilter.comfortPreference = comfortPreference;
      }
    }
    if (andClauses.length > 0) {
      shiftFilter.$and = andClauses;
    }

    const shifts = await UrgentShift.find(shiftFilter)
      .sort({ createdAt: -1 })
      .limit(20)
      .populate(
        'employerId',
        'name role phone employerProfile.companyName employerProfile.defaultContactPhone employerProfile.employerHouseholdType employerSafetyStats performanceStats unpaidDisputeStrikes'
      )
      .lean();

    const validHouseholdTypes =
      typeof employerHouseholdType === 'string' && employerHouseholdType.trim()
        ? employerHouseholdType
            .split(',')
            .map((v) => v.trim())
            .filter((v) => EMPLOYER_HOUSEHOLD_TYPES.includes(v))
        : [];
    const minSafetyNum = minSafetyRating && Number(minSafetyRating) > 0 ? Number(minSafetyRating) : 0;

    const workerCoords = req.user.location?.coordinates;

    const normalized = shifts
      .filter((s) => {
        const emp = s.employerId || {};
        if (validHouseholdTypes.length > 0) {
          const empType = emp.employerProfile?.employerHouseholdType || 'business';
          if (emp.role !== 'employer' || !validHouseholdTypes.includes(empType)) {
            return false;
          }
        }
        if (minSafetyNum > 0) {
          const avg = Number(emp.employerSafetyStats?.avgRating || 0);
          const count = Number(emp.employerSafetyStats?.reviewCount || 0);
          if (count <= 0 || avg < minSafetyNum) return false;
        }
        return true;
      })
      .map((s) => {
        const emp = s.employerId || {};
        const isAdminEmp = emp.role === 'admin';
        const isRemoteShift = s.workMode === 'remote';
        const distKm = isRemoteShift ? null : haversineDistanceKm(workerCoords, s.location?.coordinates);
        const masked = maskJobAddressForViewer(s, req.user, false);
        const safeEmployerForMatch = isAdminEmp
          ? { _id: emp._id, role: 'admin' }
          : {
              _id: emp._id,
              role: emp.role,
              employerSafetyStats: emp.employerSafetyStats,
              performanceStats: emp.performanceStats,
              unpaidDisputeStrikes: emp.unpaidDisputeStrikes,
              employerProfile: { employerHouseholdType: emp.employerProfile?.employerHouseholdType },
            };
        const matchMeta = computeJobMatchForUser(
          {
            ...s,
            employer: safeEmployerForMatch,
            distance: distKm !== null ? distKm * 1000 : null,
          },
          req.user
        );
        return {
          shiftId: String(s._id),
          title: s.title,
          tradeCategory: s.tradeCategory,
          requiredSkill: s.tradeCategory,
          categoryGroup: s.categoryGroup || 'other',
          workFormat: s.workFormat || 'one_time',
          workMode: s.workMode || 'on_site',
          careerRestartFriendly: Boolean(s.careerRestartFriendly),
          timeSlot: s.timeSlot || '',
          isInHomeJob: Boolean(s.isInHomeJob),
          comfortPreference: s.comfortPreference || 'open_to_all',
          pairFriendly: Boolean(s.pairFriendly),
          payAmount: s.payAmount,
          payType: s.payType,
          dailyWage: s.payAmount,
          city: s.city,
          pincode: s.pincode,
          hasExactAddress: masked.hasExactAddress,
          isAddressUnlocked: masked.isAddressUnlocked,
          radiusKm: s.radiusKm,
          distanceKm: distKm !== null ? Number(distKm.toFixed(1)) : null,
          employerId: String(emp._id || s.employerId),
          employerName: isAdminEmp ? 'Admin' : (emp.employerProfile?.companyName || emp.name || 'Local Employer'),
          employerHouseholdType:
            emp.role === 'employer'
              ? emp.employerProfile?.employerHouseholdType || 'business'
              : '',
          employerSafetyStats: isAdminEmp ? null : emp.employerSafetyStats || null,
          contactPhone: isAdminEmp ? '' : (emp.employerProfile?.defaultContactPhone || emp.phone || ''),
          matchMeta,
          createdAt: s.createdAt,
        };
      });

    if (isBestMatchSort) {
      normalized.sort((a, b) => (b.matchMeta?.score ?? 0) - (a.matchMeta?.score ?? 0));
    }

    return res.status(200).json({ success: true, shifts: normalized });
  } catch (err) {
    console.error('radar active-shifts error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading active shifts.' });
  }
});

// =============================================================================
// @desc    Worker fetches Urgent Shifts they have claimed (with unlocked exactAddress)
// @route   GET /api/radar/my-claimed-shifts
// @access  Private — Worker only
// =============================================================================
router.get('/my-claimed-shifts', protect, authorize('worker'), async (req, res) => {
  try {
    const shifts = await UrgentShift.find({
      $or: [{ acceptedBy: req.user._id }, { safetyCancelledBy: req.user._id }],
    })
      .sort({ createdAt: -1 })
      .limit(25)
      .populate('employerId', 'name role phone employerProfile employerSafetyStats performanceStats unpaidDisputeStrikes')
      .lean();

    const data = shifts.map((s) => {
      const isCancelledSafely =
        Array.isArray(s.safetyCancelledBy) &&
        s.safetyCancelledBy.some((id) => String(id) === String(req.user._id)) &&
        String(s.acceptedBy || '') !== String(req.user._id);
      const masked = maskJobAddressForViewer(s, req.user, !isCancelledSafely);
      if (masked.employerId && masked.employerId.role === 'admin') {
        masked.employerId = {
          _id: masked.employerId._id,
          name: 'Admin',
          role: 'admin',
          unpaidDisputeStrikes: 0,
          performanceStats: { avgRating: 0, reviewCount: 0 },
        };
      }
      return {
        ...masked,
        shiftHandshake: serializeShiftHandshake(s.shiftHandshake, 'worker', s.status),
        isSafetyCancelledByMe: isCancelledSafely,
      };
    });
    return res.status(200).json({ success: true, count: data.length, shifts: data });
  } catch (err) {
    console.error('radar my-claimed-shifts error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading claimed shifts.' });
  }
});

// =============================================================================
// @desc    Employer fetches their recent urgent shift broadcasts
// @route   GET /api/radar/my-shifts
// @access  Private — Employer or Admin
// =============================================================================
router.get('/my-shifts', protect, authorize('employer', 'admin'), async (req, res) => {
  try {
    const shifts = await UrgentShift.find({ employerId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(15)
      .populate(
        'acceptedBy',
        'name role phone avatarUrl tradeCategory city pincode performanceStats workerProfile.reliabilityScore workerProfile.isVerifiedWorker'
      )
      .lean();

    const lazyBackfills = [];
    const data = shifts.map((s) => {
      let effectiveHs = s.shiftHandshake;
      if (s.status === 'accepted') {
        const ensured = ensureHandshakePins(s.shiftHandshake);
        if (ensured.changed) {
          effectiveHs = ensured.handshake;
          lazyBackfills.push(
            UrgentShift.updateOne(
              { _id: s._id },
              { $set: { shiftHandshake: ensured.handshake } }
            ).catch(() => null)
          );
        }
      }
      const masked = maskJobAddressForViewer(s, req.user, false);
      return {
        ...masked,
        shiftHandshake: serializeShiftHandshake(effectiveHs, 'employer', s.status),
      };
    });
    if (lazyBackfills.length > 0) {
      await Promise.all(lazyBackfills);
    }
    return res.status(200).json({ success: true, shifts: data });
  } catch (err) {
    console.error('radar my-shifts error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading broadcasts.' });
  }
});

module.exports = router;
