const User = require('../models/User');
const { USER_GENDERS, WORK_MODES } = require('./tradeCategories');
const { getLoyaltyTierInfo } = require('./loyaltyHelpers');

// =============================================================================
// Shared helpers for minimal registration + "My Profile" updates
// =============================================================================

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Strip non-digits and a leading +91 / 91 country code. */
const normalizePhone = (raw) => {
  if (!raw) return '';
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
};

const normalizeEmail = (raw) => (raw ? String(raw).trim().toLowerCase() : '');

/** True when a GeoJSON point is missing or still the [0, 0] placeholder. */
const isPlaceholderLocation = (location) => {
  const coords = location?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return true;
  return Number(coords[0]) === 0 && Number(coords[1]) === 0;
};

/** Clean a string-or-array list into unique, trimmed strings. */
const cleanStringList = (value) => {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    const lower = trimmed.toLowerCase();
    if (trimmed && !seen.has(lower)) {
      seen.add(lower);
      out.push(trimmed);
    }
  }
  return out;
};

/**
 * Apply shared basic-info fields (name, phone, email, location, locationLabel)
 * from a request body onto a user document. Returns an error string or null.
 */
const applyBasicFields = async (user, body = {}) => {
  const {
    name,
    phone,
    email,
    location,
    locationLabel,
    city,
    pincode,
    bio,
    gender,
    emergencyContact,
    preferredWorkModes,
    isCareerRestart,
    hasEShramCard,
  } = body;

  if (emergencyContact !== undefined && emergencyContact && typeof emergencyContact === 'object' && user.role !== 'admin') {
    const rawName = emergencyContact.name !== undefined ? String(emergencyContact.name).trim().slice(0, 80) : (user.emergencyContact?.name || '');
    const rawRelation = emergencyContact.relation !== undefined ? String(emergencyContact.relation).trim().slice(0, 40) : (user.emergencyContact?.relation || '');
    let cleanEmPhone = user.emergencyContact?.phone || '';
    if (emergencyContact.phone !== undefined) {
      const strPhone = String(emergencyContact.phone).trim();
      if (!strPhone) {
        cleanEmPhone = '';
      } else {
        const digits = strPhone.replace(/\D/g, '');
        if (digits.length >= 10 && digits.length <= 12) {
          cleanEmPhone = normalizePhone(strPhone);
        } else {
          cleanEmPhone = strPhone.replace(/[^\d+]/g, '').slice(0, 20);
        }
      }
    }
    user.emergencyContact = {
      name: rawName,
      phone: cleanEmPhone,
      relation: rawRelation,
    };
  }

  if (gender !== undefined) {
    const cleanGender = String(gender).trim();
    if (!USER_GENDERS.includes(cleanGender)) {
      return 'Invalid gender selection.';
    }
    if (user.role !== 'admin') {
      user.gender = cleanGender;
    }
  }

  if (preferredWorkModes !== undefined && user.role !== 'admin') {
    const rawModes = Array.isArray(preferredWorkModes)
      ? preferredWorkModes
      : typeof preferredWorkModes === 'string'
        ? preferredWorkModes.split(',')
        : [];
    user.preferredWorkModes = Array.from(
      new Set(rawModes.map((m) => String(m).trim()).filter((m) => WORK_MODES.includes(m)))
    );
  }

  if (isCareerRestart !== undefined && user.role !== 'admin') {
    user.isCareerRestart = Boolean(isCareerRestart);
  }

  if (hasEShramCard !== undefined && user.role !== 'admin') {
    user.hasEShramCard = Boolean(hasEShramCard);
  }

  if (bio !== undefined) {
    const cleanBio = String(bio).trim();
    if (cleanBio.length > 500) return 'Bio cannot exceed 500 characters.';
    user.bio = cleanBio;
  }

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2) return 'Name must be at least 2 characters.';
    user.name = trimmed;
  }

  if (phone !== undefined && phone !== '') {
    const cleanPhone = normalizePhone(phone);
    if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      return 'Please enter a valid 10-digit Indian mobile number (starting with 6-9).';
    }
    if (cleanPhone !== user.phone) {
      const taken = await User.exists({ phone: cleanPhone, _id: { $ne: user._id } });
      if (taken) return 'This phone number is already registered to another account.';
      user.phone = cleanPhone;
    }
  }

  if (email !== undefined) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
      user.email = undefined;
    } else {
      if (!EMAIL_REGEX.test(cleanEmail)) return 'Please enter a valid email address.';
      if (cleanEmail !== user.email) {
        const taken = await User.exists({ email: cleanEmail, _id: { $ne: user._id } });
        if (taken) return 'This email is already registered to another account.';
        user.email = cleanEmail;
      }
    }
  }

  if (location && Array.isArray(location.coordinates) && location.coordinates.length === 2) {
    const [lng, lat] = location.coordinates.map(Number);
    if (Number.isNaN(lng) || Number.isNaN(lat) || lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      return 'Invalid coordinates. Expected [longitude, latitude].';
    }
    user.location = { type: 'Point', coordinates: [lng, lat] };
  }

  const label = locationLabel !== undefined ? locationLabel : city;
  if (label !== undefined) user.locationLabel = String(label).trim();
  if (city !== undefined) user.city = String(city).trim();
  if (pincode !== undefined) user.pincode = String(pincode).trim().slice(0, 10);

  return null;
};

/** Consistent safe user payload for API responses. */
const serializeUser = (user) => {
  const isAdmin = user.role === 'admin';
  const isPriv = Boolean(user.isPrivate || user.isPrivateAccount);
  const incomingReqs =
    Array.isArray(user.followRequests) && user.followRequests.length > 0
      ? user.followRequests
      : Array.isArray(user.followRequestsReceived)
        ? user.followRequestsReceived
        : [];

  return {
    _id: user._id,
    name: isAdmin ? 'Admin' : user.name,
    phone: isAdmin ? '' : user.phone,
    email: isAdmin ? '' : user.email || '',
    bio: isAdmin ? '' : user.bio || user.workerProfile?.bio || '',
    avatarUrl: isAdmin ? '' : user.avatarUrl || '',
    avatar: isAdmin ? '' : user.avatarUrl || '',
    voiceIntroUrl: isAdmin ? '' : user.voiceIntroUrl || user.workerProfile?.voiceIntroUrl || '',
    voiceIntroDuration: isAdmin ? 0 : Number(user.voiceIntroDuration || user.workerProfile?.voiceIntroDuration || 0),
    resumeUrl: isAdmin ? '' : user.resumeUrl || user.studentProfile?.codingProfiles?.resumeUrl || '',
    resumeFileName: isAdmin ? '' : user.resumeFileName || '',
    resumeUpdatedAt: isAdmin ? null : user.resumeUpdatedAt || null,
    isPhoneVerified: isAdmin ? false : /^\d{10}$/.test(String(user.phone || '')),
    dailyRate: Number(
      user.dailyRate || user.workerProfile?.dailyRate || user.workerProfile?.rateCard?.dailyRate || user.workerProfile?.expectedDailyWage || 0
    ),
    hourlyRate: Number(
      user.hourlyRate || user.workerProfile?.hourlyRate || user.workerProfile?.rateCard?.hourlyRate || 0
    ),
    experienceYears: Number(
      user.experienceYears ?? user.workerProfile?.rateCard?.experienceYears ?? user.workerProfile?.experienceYears ?? 0
    ),
    primaryTrade:
      user.primaryTrade || user.workerProfile?.primaryTrade || user.workerProfile?.rateCard?.primaryTrade || user.workerProfile?.localTrades?.[0] || '',
    secondaryTrades: Array.isArray(user.secondaryTrades) && user.secondaryTrades.length > 0
      ? user.secondaryTrades
      : user.workerProfile?.rateCard?.secondaryTrades || user.workerProfile?.secondaryTrades || [],
    rateNegotiable:
      user.rateNegotiable ?? user.workerProfile?.rateCard?.rateNegotiable ?? user.workerProfile?.rateNegotiable ?? true,
    completedJobsCount: Math.max(
      Number(user.completedJobsCount || user.workerProfile?.completedJobsCount || 0),
      Number(user.workerProfile?.completedShiftsCount || 0)
    ),
    isAvailableNow: Boolean(
      user.isAvailableNow || user.workerProfile?.isAvailableNow || user.workerProfile?.availableToday
    ),
    lastAvailableAt: user.lastAvailableAt || user.workerProfile?.availabilityUpdatedAt || null,
    tradeCategory: user.tradeCategory || user.workerProfile?.rateCard?.primaryTrade || 'General',
    city: user.city || user.workerProfile?.city || '',
    pincode: user.pincode || user.workerProfile?.pincode || '',
    followers: Array.isArray(user.followers) ? user.followers : [],
    following: Array.isArray(user.following) ? user.following : [],
    followersCount: Array.isArray(user.followers) ? user.followers.length : 0,
    followingCount: Array.isArray(user.following) ? user.following.length : 0,
    dmPrivacy: user.dmPrivacy || 'public',
    isPrivate: isPriv,
    isPrivateAccount: isPriv,
    followRequests: incomingReqs,
    followRequestsReceived: incomingReqs,
    followRequestsSent: Array.isArray(user.followRequestsSent) ? user.followRequestsSent : [],
    pendingFollowRequestsCount: incomingReqs.length,
    preferences: {
      theme: user.preferences?.theme || 'light',
      privacyMode: Boolean(user.preferences?.privacyMode),
      allowDirectWhatsApp: user.preferences?.allowDirectWhatsApp !== false,
      allowDirectEmail: user.preferences?.allowDirectEmail !== false,
      emailNotifications: user.preferences?.emailNotifications !== false,
    },
    ...(isAdmin
      ? {}
      : {
          emergencyContact: {
            name: user.emergencyContact?.name || '',
            phone: user.emergencyContact?.phone || '',
            relation: user.emergencyContact?.relation || '',
          },
        }),
    role: user.role,
    status: user.status,
    gender: isAdmin ? null : user.gender || 'prefer_not_to_say',
    preferredWorkModes: isAdmin
      ? []
      : Array.isArray(user.preferredWorkModes)
        ? user.preferredWorkModes
        : [],
    isCareerRestart: isAdmin ? false : Boolean(user.isCareerRestart),
    hasEShramCard: isAdmin ? false : Boolean(user.hasEShramCard),
    isEmailVerified: isAdmin ? true : Boolean(user.isEmailVerified),
    isVerified: isAdmin ? true : Boolean(user.isVerified || user.isEmailVerified),
    location: user.location || null,
    locationLabel: isAdmin ? '' : user.locationLabel || '',
    workerProfile: user.workerProfile || null,
    employerProfile: user.employerProfile || null,
    employerHouseholdType:
      user.role === 'employer'
        ? user.employerProfile?.employerHouseholdType || 'business'
        : '',
    studentProfile: user.studentProfile || null,
    employerSafetyStats: isAdmin
      ? null
      : user.employerSafetyStats || {
          avgRating: 0,
          reviewCount: 0,
          safeEnvironmentPct: 0,
          respectfulPct: 0,
          onTimePaymentPct: 0,
        },
    unpaidDisputeStrikes: isAdmin ? 0 : Number(user.unpaidDisputeStrikes || 0),
    performanceStats: isAdmin
      ? { avgRating: 0, reviewCount: 0 }
      : {
          avgRating: Number(user.performanceStats?.avgRating || 0),
          reviewCount: Number(user.performanceStats?.reviewCount || 0),
        },
    loyaltyPoints: isAdmin ? 0 : Number(user.loyaltyPoints || 0),
    loyaltyTier: isAdmin ? 'starter' : getLoyaltyTierInfo(user.loyaltyPoints).tierKey,
    pointsHistory: isAdmin
      ? []
      : Array.isArray(user.pointsHistory)
        ? user.pointsHistory.slice(0, 20)
        : [],
    savedJobs: user.savedJobs || [],
    createdAt: user.createdAt,
  };
};

module.exports = {
  INDIAN_MOBILE_REGEX,
  EMAIL_REGEX,
  normalizePhone,
  normalizeEmail,
  isPlaceholderLocation,
  cleanStringList,
  applyBasicFields,
  serializeUser,
};
