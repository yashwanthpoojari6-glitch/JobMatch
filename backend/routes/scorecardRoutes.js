const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const Application = require('../models/Application');
const { computePerformanceScorecard } = require('../utils/scorecardEngine');

// =============================================================================
// @desc    Inspect a Worker's or Student's Tamper-Proof Performance Scorecard
// @route   GET /api/scorecard/:userId
// @access  Private — Employer, Admin, or Self (read-only dossier)
// =============================================================================
router.get('/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const viewerRole = req.user?.role;
    const isSelf = String(req.user?._id) === String(userId);
    const isAuthorized = viewerRole === 'employer' || viewerRole === 'admin' || isSelf;

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Only employers, administrators, or the account owner can view this scorecard.',
      });
    }

    const targetUser = await User.findById(userId).select('-password').lean();
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Candidate not found.' });
    }

    if (targetUser.role !== 'worker' && targetUser.role !== 'student') {
      return res.status(400).json({
        success: false,
        message: 'Performance scorecards are generated for Worker and Student accounts.',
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

    // Privacy check: include phone/email only for authorized viewers AND respect user privacy preferences
    const prefs = targetUser.preferences || {};
    const isPrivate = Boolean(prefs.privacyMode);
    const canWhatsApp = isSelf || viewerRole === 'admin' || (!isPrivate && prefs.allowDirectWhatsApp !== false);
    const canEmail =
      Boolean(targetUser.email) &&
      (isSelf || viewerRole === 'admin' || (!isPrivate && prefs.allowDirectEmail !== false));

    const includePhone =
      (viewerRole === 'employer' || viewerRole === 'admin' || isSelf) && canWhatsApp;

    const targetFollowers = Array.isArray(targetUser.followers) ? targetUser.followers : [];
    const targetFollowing = Array.isArray(targetUser.following) ? targetUser.following : [];
    const viewerIdStr = String(req.user._id);
    const isFollowing = targetFollowers.some((id) => String(id) === viewerIdStr);

    res.status(200).json({
      success: true,
      scorecard,
      candidate: {
        _id: targetUser._id,
        name: targetUser.name,
        avatarUrl: targetUser.avatarUrl || '',
        phone: includePhone ? targetUser.phone : null,
        email: canEmail ? targetUser.email : '',
        canWhatsApp,
        canEmail,
        bio: targetUser.bio || targetUser.workerProfile?.bio || '',
        role: targetUser.role,
        location: targetUser.location || null,
        locationLabel: targetUser.locationLabel || '',
        followersCount: targetFollowers.length,
        followingCount: targetFollowing.length,
        isFollowing,
        dmPrivacy: targetUser.dmPrivacy || 'public',
      },
    });
  } catch (error) {
    console.error('GetScorecard Error:', error);
    res.status(500).json({ success: false, message: 'Server error generating performance scorecard.' });
  }
});

module.exports = router;
