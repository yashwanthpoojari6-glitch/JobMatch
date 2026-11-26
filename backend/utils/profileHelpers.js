const User = require('../models/User');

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
  const { name, phone, email, location, locationLabel, city, pincode, bio } = body;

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
const serializeUser = (user) => ({
  _id: user._id,
  name: user.name,
  phone: user.phone,
  email: user.email || '',
  bio: user.bio || user.workerProfile?.bio || '',
  avatarUrl: user.avatarUrl || '',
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
  isPrivateAccount: Boolean(user.isPrivateAccount),
  followRequestsReceived: Array.isArray(user.followRequestsReceived)
    ? user.followRequestsReceived
    : [],
  followRequestsSent: Array.isArray(user.followRequestsSent) ? user.followRequestsSent : [],
  pendingFollowRequestsCount: Array.isArray(user.followRequestsReceived)
    ? user.followRequestsReceived.length
    : 0,
  preferences: {
    theme: user.preferences?.theme || 'light',
    privacyMode: Boolean(user.preferences?.privacyMode),
    allowDirectWhatsApp: user.preferences?.allowDirectWhatsApp !== false,
    allowDirectEmail: user.preferences?.allowDirectEmail !== false,
    emailNotifications: user.preferences?.emailNotifications !== false,
  },
  role: user.role,
  status: user.status,
  location: user.location || null,
  locationLabel: user.locationLabel || '',
  workerProfile: user.workerProfile || null,
  employerProfile: user.employerProfile || null,
  studentProfile: user.studentProfile || null,
  savedJobs: user.savedJobs || [],
  createdAt: user.createdAt,
});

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
