const WORKER_TRADE_TAGS = [
  'Electrical',
  'Plumbing',
  'Carpentry',
  'Masonry',
  'AC/Appliance Repair',
  'Welding',
  'Fabrication',
  'Driving/Logistics',
];

const ENDORSEMENT_KEYS = ['onTime', 'cleanWork', 'fairPricing', 'repeatHires'];

function getNormalizedEndorsements(wp = {}) {
  const e = wp.endorsements || {};
  return {
    onTime: Number(e.onTime) || 0,
    cleanWork: Number(e.cleanWork) || 0,
    fairPricing: Number(e.fairPricing) || 0,
    repeatHires: Number(e.repeatHires) || 0,
  };
}

function computeWorkerReliabilityScore(wp = {}) {
  let score = 45;
  if (wp.isVerifiedWorker) score += 12;

  const samples = Array.isArray(wp.workSamples) ? wp.workSamples : [];
  const verifiedSamplesCount = samples.filter((s) => s && s.verifiedByEmployer).length;
  score += Math.min(12, verifiedSamplesCount * 4);

  const e = getNormalizedEndorsements(wp);
  const endorsementPoints =
    e.onTime * 3 + e.cleanWork * 3 + e.fairPricing * 2 + e.repeatHires * 5;
  score += Math.min(25, endorsementPoints);

  const completedShifts = Number(wp.completedShiftsCount) || 0;
  score += Math.min(6, completedShifts * 1.5);

  const avgRating = Number(wp.averageRating) || 0;
  if (avgRating > 0) {
    score += avgRating >= 4 ? 5 : Math.min(4, avgRating);
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

function haversineDistanceKm(coordsA, coordsB) {
  if (!Array.isArray(coordsA) || coordsA.length !== 2) return null;
  if (!Array.isArray(coordsB) || coordsB.length !== 2) return null;
  const [lng1, lat1] = coordsA.map(Number);
  const [lng2, lat2] = coordsB.map(Number);
  if ([lng1, lat1, lng2, lat2].some((n) => !Number.isFinite(n))) return null;
  if ((lng1 === 0 && lat1 === 0) || (lng2 === 0 && lat2 === 0)) return null;

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getEffectiveRateCard(wp = {}, rootUser = {}) {
  const rc = wp.rateCard || {};
  const primaryTrade =
    rc.primaryTrade ||
    wp.primaryTrade ||
    rootUser.primaryTrade ||
    (Array.isArray(wp.localTrades) && wp.localTrades[0]) ||
    '';
  const secondaryTrades =
    Array.isArray(rc.secondaryTrades) && rc.secondaryTrades.length > 0
      ? rc.secondaryTrades
      : Array.isArray(wp.secondaryTrades) && wp.secondaryTrades.length > 0
        ? wp.secondaryTrades
        : Array.isArray(rootUser.secondaryTrades) && rootUser.secondaryTrades.length > 0
          ? rootUser.secondaryTrades
          : Array.isArray(wp.localTrades)
            ? wp.localTrades.slice(1)
            : [];
  const rateNegotiable =
    typeof rc.rateNegotiable === 'boolean'
      ? rc.rateNegotiable
      : typeof wp.rateNegotiable === 'boolean'
        ? wp.rateNegotiable
        : typeof rootUser.rateNegotiable === 'boolean'
          ? rootUser.rateNegotiable
          : true;

  return {
    hourlyRate: Number(rc.hourlyRate || wp.hourlyRate || rootUser.hourlyRate) || 0,
    dailyRate: Number(rc.dailyRate || wp.dailyRate || rootUser.dailyRate || wp.expectedDailyWage) || 0,
    experienceYears: Number(
      rc.experienceYears ?? wp.experienceYears ?? rootUser.experienceYears
    ) || 0,
    primaryTrade,
    secondaryTrades,
    rateNegotiable,
  };
}

function getEffectiveWorkSamples(wp = {}) {
  const samples = Array.isArray(wp.workSamples) ? wp.workSamples : [];
  if (samples.length > 0) return samples;
  const legacyPhotos = Array.isArray(wp.workPhotos) ? wp.workPhotos : [];
  return legacyPhotos.map((p) => ({
    _id: p._id,
    mediaUrl: p.url,
    mediaType: 'image',
    tradeTag: (Array.isArray(wp.localTrades) && wp.localTrades[0]) || 'General Trade',
    caption: p.caption || '',
    verifiedByEmployer: false,
    createdAt: p.uploadedAt || new Date(),
  }));
}

function buildPublicWorkerPass(user, { completedJobsCount: liveCompletedJobs } = {}) {
  const plain = user.toObject ? user.toObject() : { ...user };
  const wp = plain.workerProfile || {};
  const prefs = plain.preferences || {};
  const isPrivate = Boolean(prefs.privacyMode);
  const canWhatsApp = !isPrivate && prefs.allowDirectWhatsApp !== false;
  const canEmail = Boolean(plain.email) && !isPrivate && prefs.allowDirectEmail !== false;
  const isAvailableNow = Boolean(
    plain.isAvailableNow || wp.isAvailableNow || wp.availableToday
  );
  const effectiveRateCard = getEffectiveRateCard(wp, plain);
  const storedCompleted = Math.max(
    Number(plain.completedJobsCount || wp.completedJobsCount || 0),
    Number(wp.completedShiftsCount || 0)
  );
  const completedJobsCount = Math.max(storedCompleted, Number(liveCompletedJobs) || 0);
  const reliabilityScore =
    typeof wp.reliabilityScore === 'number' && wp.endorsements
      ? Math.max(computeWorkerReliabilityScore(wp), wp.reliabilityScore)
      : computeWorkerReliabilityScore(wp);

  return {
    _id: plain._id,
    name: plain.name,
    role: plain.role,
    avatarUrl: plain.avatarUrl || '',
    bio: plain.bio || wp.bio || '',
    isPhoneVerified: /^\d{10}$/.test(String(plain.phone || '')),
    phone: canWhatsApp ? plain.phone : null,
    email: canEmail ? plain.email : '',
    canWhatsApp,
    canEmail,
    isAvailableNow,
    availableToday: isAvailableNow,
    availabilityUpdatedAt: wp.availabilityUpdatedAt || plain.updatedAt,
    city: plain.city || wp.city || '',
    pincode: plain.pincode || wp.pincode || '',
    locationLabel: plain.locationLabel || '',
    location: plain.location || null,
    workerType: wp.workerType || 'local',
    localTrades: Array.isArray(wp.localTrades) ? wp.localTrades : [],
    skills: Array.isArray(wp.skills) ? wp.skills : [],
    previousCompany: wp.previousCompany || '',
    companyIndustry: wp.companyIndustry || '',
    isVerifiedWorker: Boolean(wp.isVerifiedWorker),
    hasEShramCard: plain.role === 'admin' ? false : Boolean(plain.hasEShramCard),
    completedShiftsCount: completedJobsCount,
    completedJobsCount,
    averageRating: Number(wp.averageRating) || 0,
    totalRatings: Number(wp.totalRatings) || 0,
    primaryTrade: effectiveRateCard.primaryTrade,
    secondaryTrades: effectiveRateCard.secondaryTrades,
    dailyRate: effectiveRateCard.dailyRate,
    hourlyRate: effectiveRateCard.hourlyRate,
    experienceYears: effectiveRateCard.experienceYears,
    rateNegotiable: effectiveRateCard.rateNegotiable,
    rateCard: effectiveRateCard,
    voiceIntroUrl: plain.voiceIntroUrl || wp.voiceIntroUrl || '',
    voiceIntroDuration: Number(plain.voiceIntroDuration || wp.voiceIntroDuration || 0),
    workSamples: getEffectiveWorkSamples(wp),
    workPhotos: Array.isArray(wp.workPhotos) ? wp.workPhotos : [],
    endorsements: getNormalizedEndorsements(wp),
    reliabilityScore,
    createdAt: plain.createdAt,
  };
}

module.exports = {
  WORKER_TRADE_TAGS,
  ENDORSEMENT_KEYS,
  getNormalizedEndorsements,
  computeWorkerReliabilityScore,
  haversineDistanceKm,
  getEffectiveRateCard,
  getEffectiveWorkSamples,
  buildPublicWorkerPass,
};
