const User = require('../models/User');

const LOYALTY_TIERS = [
  { key: 'starter', minPoints: 0, maxPoints: 99 },
  { key: 'silver', minPoints: 100, maxPoints: 299 },
  { key: 'gold', minPoints: 300, maxPoints: 699 },
  { key: 'platinum', minPoints: 700, maxPoints: Infinity },
];

function getLoyaltyTierInfo(points = 0) {
  const pts = Math.max(0, Number(points) || 0);
  if (pts >= 700) {
    return { tierKey: 'platinum', points: pts, nextTierKey: null, pointsToNext: 0 };
  }
  if (pts >= 300) {
    return { tierKey: 'gold', points: pts, nextTierKey: 'platinum', pointsToNext: 700 - pts };
  }
  if (pts >= 100) {
    return { tierKey: 'silver', points: pts, nextTierKey: 'gold', pointsToNext: 300 - pts };
  }
  return { tierKey: 'starter', points: pts, nextTierKey: 'silver', pointsToNext: 100 - pts };
}

function isProfileCompleteForLoyalty(user) {
  if (!user || user.role === 'admin') return false;
  const hasName = Boolean(user.name && String(user.name).trim().length >= 2);
  const hasLocation = Boolean(user.locationLabel || user.city);
  if (!hasName || !hasLocation) return false;

  if (user.role === 'worker') {
    const wp = user.workerProfile || {};
    const hasTrades =
      (Array.isArray(wp.localTrades) && wp.localTrades.length > 0) ||
      (Array.isArray(wp.skills) && wp.skills.length > 0) ||
      Boolean(user.primaryTrade || wp.primaryTrade);
    return hasTrades;
  }

  if (user.role === 'student') {
    const sp = user.studentProfile || {};
    const hasSkills = Array.isArray(sp.skills) && sp.skills.length > 0;
    return Boolean(sp.college || hasSkills);
  }

  if (user.role === 'employer') {
    const ep = user.employerProfile || {};
    return Boolean(ep.companyName || ep.description || ep.address || user.bio);
  }

  return false;
}

/**
 * Atomically award JobMatch Loyalty Points with duplicate event protection (`eventKey`).
 * Keeps only the latest 20 entries in `pointsHistory` and never awards Admin accounts.
 */
async function awardLoyaltyPoints({ userId, points, reason, eventKey }) {
  const numPts = Math.round(Number(points) || 0);
  if (!userId || numPts <= 0 || !reason || !eventKey) {
    return null;
  }

  const filter = {
    _id: userId,
    role: { $ne: 'admin' },
    status: { $ne: 'suspended' },
    awardedLoyaltyKeys: { $ne: eventKey },
  };

  const entry = {
    eventKey: String(eventKey).slice(0, 120),
    reason: String(reason).trim().slice(0, 140),
    points: numPts,
    createdAt: new Date(),
  };

  try {
    const updated = await User.findOneAndUpdate(
      filter,
      {
        $inc: { loyaltyPoints: numPts },
        $addToSet: { awardedLoyaltyKeys: String(eventKey).slice(0, 120) },
        $push: {
          pointsHistory: {
            $each: [entry],
            $position: 0,
            $slice: 20,
          },
        },
      },
      { new: true }
    )
      .select('loyaltyPoints pointsHistory role')
      .lean();

    if (!updated) return null;
    return {
      loyaltyPoints: Number(updated.loyaltyPoints || 0),
      pointsHistory: Array.isArray(updated.pointsHistory) ? updated.pointsHistory : [],
      tier: getLoyaltyTierInfo(updated.loyaltyPoints),
    };
  } catch (err) {
    console.error('awardLoyaltyPoints error:', err.message);
    return null;
  }
}

module.exports = {
  LOYALTY_TIERS,
  getLoyaltyTierInfo,
  isProfileCompleteForLoyalty,
  awardLoyaltyPoints,
};
