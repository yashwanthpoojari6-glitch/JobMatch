const User = require('../models/User');
const EmployerSafetyReview = require('../models/EmployerSafetyReview');
const SafetyReport = require('../models/SafetyReport');

/**
 * Strip `exactAddress` from a JobPost or UrgentShift unless the viewer is:
 *  - the owning employer,
 *  - an admin, or
 *  - a confirmed/accepted worker/student (`isAcceptedApplicant === true`).
 * Always attaches `isAddressUnlocked` and `hasExactAddress`.
 */
const maskJobAddressForViewer = (jobDoc, viewerUser = null, isAcceptedApplicant = false) => {
  if (!jobDoc) return jobDoc;
  const plain = typeof jobDoc.toObject === 'function' ? jobDoc.toObject() : { ...jobDoc };

  const viewerIdStr = viewerUser?._id ? String(viewerUser._id) : viewerUser ? String(viewerUser) : '';
  const viewerRole = viewerUser?.role || '';

  const ownerId =
    plain.employer?._id ||
    plain.employer ||
    plain.employerId?._id ||
    plain.employerId ||
    '';
  const acceptedById = plain.acceptedBy?._id || plain.acceptedBy || '';

  const isOwner = Boolean(viewerIdStr && ownerId && String(ownerId) === viewerIdStr);
  const isAdmin = viewerRole === 'admin';
  const isClaimer = Boolean(viewerIdStr && acceptedById && String(acceptedById) === viewerIdStr);

  const rawAddress = typeof plain.exactAddress === 'string' ? plain.exactAddress.trim() : '';
  const hasExactAddress = rawAddress.length > 0;
  const isAddressUnlocked = Boolean(isOwner || isAdmin || isClaimer || isAcceptedApplicant);

  if (!isAddressUnlocked) {
    delete plain.exactAddress;
  } else {
    plain.exactAddress = rawAddress;
  }

  plain.hasExactAddress = hasExactAddress;
  plain.isAddressUnlocked = isAddressUnlocked;
  return plain;
};

/**
 * Anti-Retaliation check: returns true if the worker/student has an open or reviewed
 * SafetyReport against the employer.
 */
const hasActiveSafetyReport = async (workerId, employerId) => {
  if (!workerId || !employerId) return false;
  const found = await SafetyReport.exists({
    reporterId: workerId,
    reportedUserId: employerId,
    status: { $in: ['open', 'reviewed'] },
  });
  return Boolean(found);
};

/**
 * Recompute aggregated `employerSafetyStats` on the Employer's User document.
 */
const recomputeEmployerSafetyStats = async (employerId) => {
  if (!employerId) return null;
  const reviews = await EmployerSafetyReview.find({ employerId })
    .select('rating safeEnvironment respectfulBehavior onTimePayment')
    .lean();

  const reviewCount = reviews.length;
  if (reviewCount === 0) {
    const emptyStats = {
      avgRating: 0,
      reviewCount: 0,
      safeEnvironmentPct: 0,
      respectfulPct: 0,
      onTimePaymentPct: 0,
    };
    await User.updateOne({ _id: employerId }, { $set: { employerSafetyStats: emptyStats } });
    return emptyStats;
  }

  const sumRating = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const safeCount = reviews.filter((r) => r.safeEnvironment !== false).length;
  const respectCount = reviews.filter((r) => r.respectfulBehavior !== false).length;
  const payCount = reviews.filter((r) => r.onTimePayment !== false).length;

  const stats = {
    avgRating: Number((sumRating / reviewCount).toFixed(1)),
    reviewCount,
    safeEnvironmentPct: Math.round((safeCount / reviewCount) * 100),
    respectfulPct: Math.round((respectCount / reviewCount) * 100),
    onTimePaymentPct: Math.round((payCount / reviewCount) * 100),
  };

  await User.updateOne({ _id: employerId }, { $set: { employerSafetyStats: stats } });
  return stats;
};

module.exports = {
  maskJobAddressForViewer,
  hasActiveSafetyReport,
  recomputeEmployerSafetyStats,
};
