const mongoose = require('mongoose');
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const User = require('../models/User');
const UrgentShift = require('../models/UrgentShift');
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

    const { isAvailableNow, lng, lat, city, pincode, tradeCategory, locationLabel } = req.body;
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
      if (
        cleanTrade !== 'General' &&
        !user.workerProfile.localTrades?.some(
          (t) => t.toLowerCase() === cleanTrade.toLowerCase()
        )
      ) {
        user.workerProfile.localTrades = [cleanTrade, ...(user.workerProfile.localTrades || [])];
      }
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
    const { lng, lat, radiusKm, tradeCategory, city, pincode } = req.query;
    const useGeo = hasValidCoordinates(lng, lat);
    const maxRadiusKm = Math.min(50, Math.max(1, parseFloat(radiusKm) || 10));

    const filter = {
      role: 'worker',
      status: 'active',
      $or: [{ isAvailableNow: true }, { 'workerProfile.isAvailableNow': true }],
    };

    const andClauses = [];

    if (tradeCategory && tradeCategory.trim() && tradeCategory.trim() !== 'All') {
      const regex = new RegExp(tradeCategory.trim(), 'i');
      andClauses.push({
        $or: [
          { tradeCategory: { $regex: regex } },
          { 'workerProfile.rateCard.primaryTrade': { $regex: regex } },
          { 'workerProfile.localTrades': { $regex: regex } },
          { 'workerProfile.skills': { $regex: regex } },
        ],
      });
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
      'name phone avatarUrl city pincode isAvailableNow lastAvailableAt tradeCategory isPrivate isPrivateAccount dmPrivacy followers followRequests followRequestsReceived location locationLabel preferences workerProfile createdAt'
    );

    if (!useGeo) {
      query = query.sort({ lastAvailableAt: -1, 'workerProfile.availabilityUpdatedAt': -1 });
    }

    const rawWorkers = await query.limit(60).lean();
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

      return {
        _id: w._id,
        name: w.name,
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
        voiceIntroUrl: w.voiceIntroUrl || wp.voiceIntroUrl || '',
        voiceIntroDuration: Number(w.voiceIntroDuration || wp.voiceIntroDuration || 0),
        localTrades: Array.isArray(wp.localTrades) ? wp.localTrades : [],
      };
    });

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
    const { title, tradeCategory, payAmount, payType, city, pincode, lng, lat, radiusKm } =
      req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: 'Shift title is required.' });
    }
    if (!tradeCategory || !String(tradeCategory).trim()) {
      return res.status(400).json({ success: false, message: 'Trade category is required.' });
    }
    if (payAmount === undefined || Number(payAmount) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid pay amount is required.' });
    }
    if (!city || !String(city).trim()) {
      return res.status(400).json({ success: false, message: 'City is required.' });
    }

    const cleanCity = String(city).trim().toLowerCase();
    const cleanPincode = typeof pincode === 'string' ? pincode.trim().slice(0, 10) : '';
    const cleanPayType = ['hourly', 'daily', 'fixed'].includes(payType) ? payType : 'daily';
    const cleanRadius = Math.min(100, Math.max(1, Number(radiusKm) || 10));
    const coords = hasValidCoordinates(lng, lat) ? [Number(lng), Number(lat)] : [0, 0];

    const shift = await UrgentShift.create({
      employerId: req.user._id,
      title: String(title).trim(),
      tradeCategory: String(tradeCategory).trim(),
      payAmount: Number(payAmount),
      payType: cleanPayType,
      city: cleanCity,
      pincode: cleanPincode,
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
        payAmount: shift.payAmount,
        payType: shift.payType,
        dailyWage: shift.payAmount,
        city: shift.city,
        pincode: shift.pincode,
        radiusKm: shift.radiusKm,
        location: shift.location,
        employerId: String(req.user._id),
        employerName,
        contactPhone: req.user.employerProfile?.defaultContactPhone || req.user.phone || '',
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

    const updatedShift = await UrgentShift.findOneAndUpdate(
      { _id: shiftId, status: 'open' },
      { $set: { status: 'accepted', acceptedBy: req.user._id } },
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

    return res.status(200).json({
      success: true,
      message: 'Urgent shift accepted! The employer has received your details.',
      shift: updatedShift,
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

    if (!workerCity && !workerPincode) {
      return res.status(200).json({ success: true, shifts: [] });
    }

    const areaClauses = [];
    if (workerCity) areaClauses.push({ city: workerCity });
    if (workerPincode) areaClauses.push({ pincode: workerPincode });

    const shifts = await UrgentShift.find({
      status: 'open',
      $or: areaClauses,
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .populate('employerId', 'name phone employerProfile.companyName employerProfile.defaultContactPhone')
      .lean();

    const workerCoords = req.user.location?.coordinates;

    const normalized = shifts.map((s) => {
      const emp = s.employerId || {};
      const distKm = haversineDistanceKm(workerCoords, s.location?.coordinates);
      return {
        shiftId: String(s._id),
        title: s.title,
        tradeCategory: s.tradeCategory,
        requiredSkill: s.tradeCategory,
        payAmount: s.payAmount,
        payType: s.payType,
        dailyWage: s.payAmount,
        city: s.city,
        pincode: s.pincode,
        radiusKm: s.radiusKm,
        distanceKm: distKm !== null ? Number(distKm.toFixed(1)) : null,
        employerId: String(emp._id || s.employerId),
        employerName: emp.employerProfile?.companyName || emp.name || 'Local Employer',
        contactPhone: emp.employerProfile?.defaultContactPhone || emp.phone || '',
        createdAt: s.createdAt,
      };
    });

    return res.status(200).json({ success: true, shifts: normalized });
  } catch (err) {
    console.error('radar active-shifts error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading active shifts.' });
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
        'name phone avatarUrl tradeCategory city pincode workerProfile.reliabilityScore workerProfile.isVerifiedWorker'
      )
      .lean();

    return res.status(200).json({ success: true, shifts });
  } catch (err) {
    console.error('radar my-shifts error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading broadcasts.' });
  }
});

module.exports = router;
