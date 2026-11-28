const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const Application = require('../models/Application');
const { computePerformanceScorecard } = require('../utils/scorecardEngine');
const {
  sanitizeAdminIdentity,
  isTargetPrivate,
  canViewPrivateUser,
  getFollowStatus,
} = require('../utils/privacyHelpers');

// =============================================================================
// @desc    Inspect a Worker's or Student's Tamper-Proof Performance Scorecard
// @route   GET /api/scorecard/:userId
// @access  Private (Strictly gated by Instagram-style Privacy when isPrivate=true)
// =============================================================================
router.get('/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const rawTarget = await User.findById(userId).select('-password').lean();
    if (!rawTarget) {
      return res.status(404).json({ success: false, message: 'Candidate not found.' });
    }

    const targetUser = sanitizeAdminIdentity(rawTarget);
    if (targetUser.role !== 'worker' && targetUser.role !== 'student') {
      return res.status(400).json({
        success: false,
        message: 'Performance scorecards are generated for Worker and Student accounts.',
      });
    }

    const viewerRole = req.user?.role;
    const isSelf = String(req.user?._id) === String(userId);
    const isPriv = isTargetPrivate(targetUser);
    const canViewPriv = canViewPrivateUser(req.user, targetUser);
    const followStatus = getFollowStatus(req.user, targetUser);
    const targetFollowers = Array.isArray(targetUser.followers) ? targetUser.followers : [];
    const targetFollowing = Array.isArray(targetUser.following) ? targetUser.following : [];

    if (!canViewPriv) {
      return res.status(200).json({
        success: true,
        isLocked: true,
        canViewDetails: false,
        scorecard: null,
        candidate: {
          _id: targetUser._id,
          name: targetUser.name,
          avatarUrl: targetUser.avatarUrl || '',
          avatar: targetUser.avatarUrl || '',
          role: targetUser.role,
          isPrivate: true,
          isPrivateAccount: true,
          isLocked: true,
          followersCount: targetFollowers.length,
          followingCount: targetFollowing.length,
          followStatus,
          isFollowing: false,
          phone: null,
          email: '',
          canWhatsApp: false,
          canEmail: false,
          canMessage: false,
          resumeUrl: '',
          resumeFileName: '',
          resumeUpdatedAt: null,
        },
      });
    }

    let completedApps = [];
    if (targetUser.role === 'worker') {
      completedApps = await Application.find({
        worker: targetUser._id,
        status: 'completed',
      })
        .populate('job', 'title requiredSkill dailyWage')
        .sort({ completedAt: -1, updatedAt: -1 })
        .lean();
    }

    const scorecard = computePerformanceScorecard(targetUser, completedApps);

    const prefs = targetUser.preferences || {};
    const hideContact = Boolean(prefs.privacyMode) && !isSelf && viewerRole !== 'admin';
    const canWhatsApp =
      !hideContact && (isSelf || viewerRole === 'admin' || prefs.allowDirectWhatsApp !== false);
    const canEmail =
      Boolean(targetUser.email) &&
      !hideContact &&
      (isSelf || viewerRole === 'admin' || prefs.allowDirectEmail !== false);

    const includePhone =
      (viewerRole === 'employer' || viewerRole === 'admin' || isSelf) && canWhatsApp;

    const dmPriv = targetUser.dmPrivacy || 'public';
    const isFollowing = followStatus === 'following';
    const canMessage =
      viewerRole === 'admin' || isSelf || dmPriv === 'public' || isFollowing;

    res.status(200).json({
      success: true,
      isLocked: false,
      canViewDetails: true,
      scorecard,
      candidate: {
        _id: targetUser._id,
        name: targetUser.name,
        avatarUrl: targetUser.avatarUrl || '',
        avatar: targetUser.avatarUrl || '',
        phone: includePhone ? targetUser.phone : null,
        email: canEmail ? targetUser.email : '',
        canWhatsApp,
        canEmail,
        canMessage,
        bio: targetUser.bio || targetUser.workerProfile?.bio || '',
        role: targetUser.role,
        location: targetUser.location || null,
        locationLabel: targetUser.locationLabel || '',
        isPrivate: isPriv,
        isPrivateAccount: isPriv,
        isLocked: false,
        followersCount: targetFollowers.length,
        followingCount: targetFollowing.length,
        followStatus,
        isFollowing,
        dmPrivacy: dmPriv,
        resumeUrl:
          targetUser.role === 'student'
            ? targetUser.resumeUrl || targetUser.studentProfile?.codingProfiles?.resumeUrl || ''
            : '',
        resumeFileName: targetUser.role === 'student' ? targetUser.resumeFileName || '' : '',
        resumeUpdatedAt: targetUser.role === 'student' ? targetUser.resumeUpdatedAt || null : null,
      },
    });
  } catch (error) {
    console.error('GetScorecard Error:', error);
    res.status(500).json({ success: false, message: 'Server error generating performance scorecard.' });
  }
});

module.exports = router;
