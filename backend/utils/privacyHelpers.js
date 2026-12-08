function isAdminUser(user) {
  return Boolean(user && user.role === 'admin');
}

function sanitizeAdminIdentity(user) {
  if (!user || typeof user !== 'object') return user;
  const plain = user.toObject ? user.toObject() : { ...user };
  if (plain.role === 'admin') {
    plain.name = 'Admin';
    plain.phone = '';
    plain.email = '';
    plain.avatarUrl = '';
    plain.avatar = '';
    plain.gender = null;
    plain.preferredWorkModes = [];
    plain.isCareerRestart = false;
    plain.hasEShramCard = false;
    plain.unpaidDisputeStrikes = 0;
    plain.performanceStats = { avgRating: 0, reviewCount: 0 };
    plain.loyaltyPoints = 0;
    plain.pointsHistory = [];
    delete plain.emergencyContact;
  }
  return plain;
}

function isTargetPrivate(target) {
  return Boolean(target && (target.isPrivate || target.isPrivateAccount));
}

function canViewPrivateUser(viewer, target) {
  if (!target) return false;
  if (!isTargetPrivate(target)) return true;

  const viewerIdStr = viewer?._id ? String(viewer._id) : viewer ? String(viewer) : '';
  const targetIdStr = target?._id ? String(target._id) : '';
  if (viewerIdStr && targetIdStr && viewerIdStr === targetIdStr) return true;
  if (viewer?.role === 'admin') return true;
  if (!viewerIdStr) return false;

  const targetFollowers = Array.isArray(target.followers) ? target.followers : [];
  if (targetFollowers.some((id) => String(id?._id || id) === viewerIdStr)) {
    return true;
  }

  const viewerFollowing = Array.isArray(viewer?.following) ? viewer.following : [];
  if (targetIdStr && viewerFollowing.some((id) => String(id?._id || id) === targetIdStr)) {
    return true;
  }

  return false;
}

function getFollowStatus(viewer, target) {
  const viewerIdStr = viewer?._id ? String(viewer._id) : viewer ? String(viewer) : '';
  const targetIdStr = target?._id ? String(target._id) : '';
  if (!viewerIdStr || !targetIdStr || viewerIdStr === targetIdStr) return 'none';

  const viewerFollowing = Array.isArray(viewer?.following) ? viewer.following : [];
  const targetFollowers = Array.isArray(target?.followers) ? target.followers : [];
  if (
    viewerFollowing.some((id) => String(id?._id || id) === targetIdStr) ||
    targetFollowers.some((id) => String(id?._id || id) === viewerIdStr)
  ) {
    return 'following';
  }

  const viewerSent = Array.isArray(viewer?.followRequestsSent) ? viewer.followRequestsSent : [];
  const targetReqs = [
    ...(Array.isArray(target?.followRequests) ? target.followRequests : []),
    ...(Array.isArray(target?.followRequestsReceived) ? target.followRequestsReceived : []),
  ];
  if (
    viewerSent.some((id) => String(id?._id || id) === targetIdStr) ||
    targetReqs.some((id) => String(id?._id || id) === viewerIdStr)
  ) {
    return 'requested';
  }

  return 'none';
}

function stripPrivateFields(viewer, target) {
  const safeTarget = sanitizeAdminIdentity(target);
  if (!safeTarget) return safeTarget;

  const isPriv = isTargetPrivate(safeTarget);
  const canView = canViewPrivateUser(viewer, safeTarget);
  const followStatus = getFollowStatus(viewer, safeTarget);

  if (canView) {
    const isSelf = Boolean(
      viewer && String(viewer._id || viewer) === String(safeTarget._id)
    );
    if (!isSelf && viewer?.role !== 'admin') {
      delete safeTarget.emergencyContact;
    } else if (safeTarget.role === 'admin') {
      delete safeTarget.emergencyContact;
    }
    return {
      ...safeTarget,
      avatar: safeTarget.role === 'admin' ? '' : safeTarget.avatarUrl || '',
      isPrivate: isPriv,
      isPrivateAccount: isPriv,
      isLocked: false,
      canViewDetails: true,
      followStatus,
    };
  }

  return {
    _id: safeTarget._id,
    name: safeTarget.name,
    role: safeTarget.role,
    avatarUrl: safeTarget.avatarUrl || '',
    avatar: safeTarget.avatarUrl || '',
    gender: null,
    preferredWorkModes: [],
    isCareerRestart: false,
    hasEShramCard: false,
    unpaidDisputeStrikes: 0,
    performanceStats: { avgRating: 0, reviewCount: 0 },
    loyaltyPoints: 0,
    pointsHistory: [],
    isPrivate: true,
    isPrivateAccount: true,
    isLocked: true,
    canViewDetails: false,
    canMessage: false,
    followStatus,
    followersCount: Array.isArray(safeTarget.followers) ? safeTarget.followers.length : 0,
    followingCount: Array.isArray(safeTarget.following) ? safeTarget.following.length : 0,
    phone: null,
    email: '',
    canWhatsApp: false,
    canEmail: false,
    workSamples: [],
    workPhotos: [],
    voiceIntroUrl: '',
    voiceIntroDuration: 0,
    resumeUrl: '',
    resumeFileName: '',
    resumeUpdatedAt: null,
    rateCard: null,
    scorecard: null,
  };
}

module.exports = {
  isAdminUser,
  sanitizeAdminIdentity,
  isTargetPrivate,
  canViewPrivateUser,
  getFollowStatus,
  stripPrivateFields,
};
