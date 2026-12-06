const mongoose = require('mongoose');
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { handleAvatarUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const User = require('../models/User');
const Application = require('../models/Application');
const FeedPost = require('../models/FeedPost');
const Notification = require('../models/Notification');
const { serializeUser } = require('../utils/profileHelpers');
const { getPublicGender } = require('../utils/tradeCategories');
const { computePerformanceScorecard } = require('../utils/scorecardEngine');
const {
  computeWorkerReliabilityScore,
  getNormalizedEndorsements,
  getEffectiveRateCard,
  getEffectiveWorkSamples,
} = require('../utils/workerHelpers');
const {
  sanitizeAdminIdentity,
  isTargetPrivate,
  canViewPrivateUser,
  getFollowStatus,
} = require('../utils/privacyHelpers');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');

// =============================================================================
// @desc    Upload or replace the authenticated user's profile picture (avatar)
// @route   POST /api/users/avatar
// @access  Private
// =============================================================================
router.post('/avatar', protect, uploadLimiter, handleAvatarUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid JPG, PNG, or WebP image (max 3 MB).',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Master Admin stays anonymous with the standard Admin badge.',
      });
    }

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/avatars',
      resourceType: 'image',
    });

    const previousAvatarUrl = user.avatarUrl;
    user.avatarUrl = uploaded.secureUrl;
    await user.save();

    if (previousAvatarUrl && previousAvatarUrl !== uploaded.secureUrl) {
      deleteFromCloudinaryByUrl(previousAvatarUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Profile photo updated successfully!',
      avatarUrl: user.avatarUrl,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('uploadAvatar Error:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? error.message : 'Server error uploading profile photo.',
    });
  }
});

// =============================================================================
// @desc    Remove the authenticated user's profile picture (revert to initials)
// @route   DELETE /api/users/avatar
// @access  Private
// =============================================================================
router.delete('/avatar', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    const previousAvatarUrl = user.avatarUrl;
    user.avatarUrl = '';
    await user.save();

    if (previousAvatarUrl) {
      deleteFromCloudinaryByUrl(previousAvatarUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Profile photo removed.',
      avatarUrl: '',
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('deleteAvatar Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error removing profile photo.',
    });
  }
});

// =============================================================================
// @desc    Toggle Private Account setting (Instagram-style Privacy)
// @route   PATCH /api/users/privacy
// @access  Private
// =============================================================================
router.patch('/privacy', protect, async (req, res) => {
  try {
    const rawVal =
      typeof req.body?.isPrivate === 'boolean'
        ? req.body.isPrivate
        : typeof req.body?.isPrivateAccount === 'boolean'
          ? req.body.isPrivateAccount
          : null;

    const myId = req.user._id;
    const current = await User.findById(myId).select(
      'isPrivate isPrivateAccount followRequests followRequestsReceived name role'
    );
    if (!current) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const nextPrivate =
      rawVal !== null ? rawVal : !(current.isPrivate || current.isPrivateAccount);

    const pendingIds = Array.from(
      new Set([
        ...(Array.isArray(current.followRequests) ? current.followRequests.map(String) : []),
        ...(Array.isArray(current.followRequestsReceived)
          ? current.followRequestsReceived.map(String)
          : []),
      ])
    );

    let updatedMe;
    if (!nextPrivate && pendingIds.length > 0) {
      updatedMe = await User.findByIdAndUpdate(
        myId,
        {
          $set: {
            isPrivate: false,
            isPrivateAccount: false,
            followRequests: [],
            followRequestsReceived: [],
          },
          $addToSet: { followers: { $each: pendingIds } },
        },
        { new: true }
      ).select('-password');

      await Promise.all([
        User.updateMany(
          { _id: { $in: pendingIds } },
          {
            $addToSet: { following: myId },
            $pull: { followRequestsSent: myId },
          }
        ),
        Notification.deleteMany({ recipient: myId, type: 'follow_request' }),
      ]);

      const io = req.app.get('io');
      const accepterName = current.role === 'admin' ? 'Admin' : current.name;
      for (const reqId of pendingIds) {
        await createAndEmitNotification({
          io,
          recipientId: reqId,
          senderUser: current,
          type: 'follow_request_accepted',
          message: `${accepterName} accepted your follow request`,
          referenceId: String(myId),
        });
        if (io) {
          io.to(`user:${String(reqId)}`).emit('follow_request_accepted', {
            accepterId: String(myId),
            accepterName,
          });
        }
      }
    } else {
      updatedMe = await User.findByIdAndUpdate(
        myId,
        { $set: { isPrivate: nextPrivate, isPrivateAccount: nextPrivate } },
        { new: true }
      ).select('-password');
    }

    return res.status(200).json({
      success: true,
      isPrivate: Boolean(updatedMe?.isPrivate || updatedMe?.isPrivateAccount),
      isPrivateAccount: Boolean(updatedMe?.isPrivate || updatedMe?.isPrivateAccount),
      user: serializeUser(updatedMe),
    });
  } catch (error) {
    console.error('updatePrivacy Error:', error);
    return res.status(500).json({ success: false, message: 'Server error updating privacy.' });
  }
});

// =============================================================================
// @desc    Get incoming pending follow requests
// @route   GET /api/users/follow-requests
// @access  Private
// =============================================================================
router.get('/follow-requests', protect, async (req, res) => {
  try {
    const me = await User.findById(req.user._id)
      .select('followRequests followRequestsReceived')
      .lean();

    const mergedIds = Array.from(
      new Set([
        ...(Array.isArray(me?.followRequests) ? me.followRequests.map(String) : []),
        ...(Array.isArray(me?.followRequestsReceived) ? me.followRequestsReceived.map(String) : []),
      ])
    ).filter((id) => mongoose.Types.ObjectId.isValid(id));

    const requesters = mergedIds.length
      ? await User.find({ _id: { $in: mergedIds }, status: 'active' })
          .select('_id name role avatarUrl isPrivate isPrivateAccount workerProfile.localTrades employerProfile.companyName studentProfile.college')
          .lean()
      : [];

    const requests = requesters.map((u) => {
      const safe = sanitizeAdminIdentity(u);
      return {
        _id: safe._id,
        name: safe.name,
        role: safe.role,
        avatarUrl: safe.avatarUrl || '',
        avatar: safe.avatarUrl || '',
        isPrivate: Boolean(safe.isPrivate || safe.isPrivateAccount),
        workerProfile: safe.workerProfile
          ? { trades: safe.workerProfile.localTrades || [] }
          : undefined,
        employerProfile: safe.employerProfile,
        studentProfile: safe.studentProfile,
      };
    });

    return res.status(200).json({
      success: true,
      requests,
      count: requests.length,
    });
  } catch (error) {
    console.error('getFollowRequests Error:', error);
    return res.status(500).json({ success: false, message: 'Server error loading follow requests.' });
  }
});

// =============================================================================
// @desc    Accept an incoming follow request
// @route   POST /api/users/follow-requests/:requesterId/accept
// @access  Private
// =============================================================================
router.post('/follow-requests/:requesterId/accept', protect, async (req, res) => {
  try {
    const { requesterId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(requesterId)) {
      return res.status(400).json({ success: false, message: 'Invalid requesterId.' });
    }

    const myId = req.user._id;
    const requester = await User.findById(requesterId).select('_id name role avatarUrl isPrivate isPrivateAccount');
    if (!requester) {
      await Promise.all([
        User.findByIdAndUpdate(myId, {
          $pull: { followRequests: requesterId, followRequestsReceived: requesterId },
        }),
        Notification.deleteMany({ recipient: myId, sender: requesterId, type: 'follow_request' }),
      ]);
      return res.status(404).json({ success: false, message: 'Requester user not found.' });
    }

    const [updatedMe, updatedRequester] = await Promise.all([
      User.findByIdAndUpdate(
        myId,
        {
          $pull: { followRequests: requester._id, followRequestsReceived: requester._id },
          $addToSet: { followers: requester._id },
        },
        { new: true }
      ).select('followers followRequests followRequestsReceived'),
      User.findByIdAndUpdate(
        requester._id,
        {
          $pull: { followRequestsSent: myId },
          $addToSet: { following: myId },
        },
        { new: true }
      ).select('following followRequestsSent'),
      Notification.deleteMany({ recipient: myId, sender: requester._id, type: 'follow_request' }),
    ]);

    const io = req.app.get('io');
    const safeAccepterName = req.user.role === 'admin' ? 'Admin' : req.user.name;
    const safeRequesterName = requester.role === 'admin' ? 'Admin' : requester.name;

    await Promise.all([
      createAndEmitNotification({
        io,
        recipientId: myId,
        senderUser: requester,
        type: 'new_follower',
        message: `${safeRequesterName} started following you`,
        referenceId: String(requester._id),
        isRead: true,
        emit: false,
      }),
      createAndEmitNotification({
        io,
        recipientId: requester._id,
        senderUser: req.user,
        type: 'follow_request_accepted',
        message: `${safeAccepterName} accepted your follow request`,
        referenceId: String(myId),
      }),
    ]);

    if (io) {
      io.to(`user:${String(requester._id)}`).emit('follow_request_accepted', {
        accepterId: String(myId),
        accepterName: safeAccepterName,
        myFollowingIds: (updatedRequester?.following || []).map((id) => String(id)),
        myFollowRequestsSent: (updatedRequester?.followRequestsSent || []).map((id) => String(id)),
      });
    }

    const remainingIds = Array.from(
      new Set([
        ...(updatedMe?.followRequests || []).map(String),
        ...(updatedMe?.followRequestsReceived || []).map(String),
      ])
    );

    const unreadCount = await Notification.countDocuments({ recipient: myId, isRead: false });
    if (io) {
      io.to(`user:${String(myId)}`).emit('notifications_sync', {
        unreadCount,
        pendingCount: remainingIds.length,
      });
    }

    return res.status(200).json({
      success: true,
      action: 'accept',
      remainingCount: remainingIds.length,
      followersCount: updatedMe?.followers?.length || 0,
      followersIds: (updatedMe?.followers || []).map(String),
      followRequests: remainingIds,
      followRequestsReceived: remainingIds,
      unreadCount,
    });
  } catch (error) {
    console.error('acceptFollowRequest Error:', error);
    return res.status(500).json({ success: false, message: 'Server error accepting follow request.' });
  }
});

// =============================================================================
// @desc    Decline an incoming follow request
// @route   POST /api/users/follow-requests/:requesterId/decline
// @access  Private
// =============================================================================
router.post('/follow-requests/:requesterId/decline', protect, async (req, res) => {
  try {
    const { requesterId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(requesterId)) {
      return res.status(400).json({ success: false, message: 'Invalid requesterId.' });
    }

    const myId = req.user._id;
    const [updatedMe] = await Promise.all([
      User.findByIdAndUpdate(
        myId,
        { $pull: { followRequests: requesterId, followRequestsReceived: requesterId } },
        { new: true }
      ).select('followers followRequests followRequestsReceived'),
      User.findByIdAndUpdate(requesterId, {
        $pull: { followRequestsSent: myId },
      }),
      Notification.deleteMany({ recipient: myId, sender: requesterId, type: 'follow_request' }),
    ]);

    const remainingIds = Array.from(
      new Set([
        ...(updatedMe?.followRequests || []).map(String),
        ...(updatedMe?.followRequestsReceived || []).map(String),
      ])
    );

    const unreadCount = await Notification.countDocuments({ recipient: myId, isRead: false });
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${String(myId)}`).emit('notifications_sync', {
        unreadCount,
        pendingCount: remainingIds.length,
      });
    }

    return res.status(200).json({
      success: true,
      action: 'decline',
      remainingCount: remainingIds.length,
      followersCount: updatedMe?.followers?.length || 0,
      followRequests: remainingIds,
      followRequestsReceived: remainingIds,
      unreadCount,
    });
  } catch (error) {
    console.error('declineFollowRequest Error:', error);
    return res.status(500).json({ success: false, message: 'Server error declining follow request.' });
  }
});

// =============================================================================
// @desc    Remove an existing follower
// @route   DELETE /api/users/followers/:followerId
// @access  Private
// =============================================================================
router.delete('/followers/:followerId', protect, async (req, res) => {
  try {
    const { followerId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(followerId)) {
      return res.status(400).json({ success: false, message: 'Invalid followerId.' });
    }

    const myId = req.user._id;
    const [updatedMe] = await Promise.all([
      User.findByIdAndUpdate(
        myId,
        { $pull: { followers: followerId } },
        { new: true }
      ).select('followers'),
      User.findByIdAndUpdate(followerId, {
        $pull: { following: myId },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Follower removed.',
      followersCount: updatedMe?.followers?.length || 0,
    });
  } catch (error) {
    console.error('removeFollower Error:', error);
    return res.status(500).json({ success: false, message: 'Server error removing follower.' });
  }
});

// =============================================================================
// @desc    Follow or request to follow a target user (Public vs Private)
// @route   POST /api/users/:targetId/follow
// @access  Private
// =============================================================================
router.post('/:targetId/follow', protect, async (req, res) => {
  try {
    const { targetId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ success: false, message: 'Invalid targetId.' });
    }

    const myId = req.user._id;
    if (String(myId) === String(targetId)) {
      return res.status(400).json({ success: false, message: 'Cannot follow yourself.' });
    }

    const target = await User.findById(targetId).select(
      '_id name role followers isPrivate isPrivateAccount followRequests followRequestsReceived'
    );
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const alreadyFollowing =
      (Array.isArray(target.followers) &&
        target.followers.some((id) => String(id) === String(myId))) ||
      (Array.isArray(req.user.following) &&
        req.user.following.some((id) => String(id) === String(target._id)));

    const io = req.app.get('io');

    if (alreadyFollowing) {
      return res.status(200).json({
        success: true,
        followStatus: 'following',
        isFollowing: true,
        targetFollowersCount: target.followers?.length || 0,
        myFollowingCount: req.user.following?.length || 0,
        myFollowingIds: (req.user.following || []).map(String),
        myFollowRequestsSent: (req.user.followRequestsSent || []).map(String),
      });
    }

    if (isTargetPrivate(target)) {
      const [updatedMe, updatedTarget] = await Promise.all([
        User.findByIdAndUpdate(
          myId,
          { $addToSet: { followRequestsSent: target._id } },
          { new: true }
        ).select('following followRequestsSent'),
        User.findByIdAndUpdate(
          target._id,
          { $addToSet: { followRequests: myId, followRequestsReceived: myId } },
          { new: true }
        ).select('followers followRequests followRequestsReceived'),
      ]);

      const pendingCount = Array.from(
        new Set([
          ...(updatedTarget?.followRequests || []).map(String),
          ...(updatedTarget?.followRequestsReceived || []).map(String),
        ])
      ).length;

      const senderName = req.user.role === 'admin' ? 'Admin' : req.user.name;
      await createAndEmitNotification({
        io,
        recipientId: target._id,
        senderUser: req.user,
        type: 'follow_request',
        message: `${senderName} requested to follow you`,
        referenceId: String(myId),
        deduplicateFollowRequest: true,
      });

      if (io) {
        const reqPayload = {
          requesterId: String(myId),
          requesterName: senderName,
          requesterRole: req.user.role,
          requesterAvatar: req.user.role === 'admin' ? '' : req.user.avatarUrl || '',
          pendingCount,
        };
        io.to(`user:${String(target._id)}`).emit('new_follow_request', reqPayload);
        io.to(`user:${String(target._id)}`).emit('follow_request_received', reqPayload);
      }

      return res.status(200).json({
        success: true,
        followStatus: 'requested',
        isFollowing: false,
        targetFollowersCount: updatedTarget?.followers?.length || 0,
        myFollowingCount: updatedMe?.following?.length || 0,
        myFollowingIds: (updatedMe?.following || []).map(String),
        myFollowRequestsSent: (updatedMe?.followRequestsSent || []).map(String),
      });
    }

    // Public account -> instant follow
    const [updatedMe, updatedTarget] = await Promise.all([
      User.findByIdAndUpdate(
        myId,
        {
          $addToSet: { following: target._id },
          $pull: { followRequestsSent: target._id },
        },
        { new: true }
      ).select('following followRequestsSent'),
      User.findByIdAndUpdate(
        target._id,
        {
          $addToSet: { followers: myId },
          $pull: { followRequests: myId, followRequestsReceived: myId },
        },
        { new: true }
      ).select('followers'),
      Notification.deleteMany({ recipient: target._id, sender: myId, type: 'follow_request' }),
    ]);

    const senderName = req.user.role === 'admin' ? 'Admin' : req.user.name;
    await createAndEmitNotification({
      io,
      recipientId: target._id,
      senderUser: req.user,
      type: 'new_follower',
      message: `${senderName} started following you`,
      referenceId: String(myId),
    });

    if (io) {
      io.to(`user:${String(target._id)}`).emit('follow_updated', {
        targetUserId: String(target._id),
        followerId: String(myId),
        isFollowing: true,
        followersCount: updatedTarget?.followers?.length || 0,
      });
    }

    return res.status(200).json({
      success: true,
      followStatus: 'following',
      isFollowing: true,
      targetFollowersCount: updatedTarget?.followers?.length || 0,
      myFollowingCount: updatedMe?.following?.length || 0,
      myFollowingIds: (updatedMe?.following || []).map(String),
      myFollowRequestsSent: (updatedMe?.followRequestsSent || []).map(String),
    });
  } catch (error) {
    console.error('followUser Error:', error);
    return res.status(500).json({ success: false, message: 'Server error following user.' });
  }
});

// =============================================================================
// @desc    Unfollow or cancel pending follow request
// @route   DELETE /api/users/:targetId/follow
// @access  Private
// =============================================================================
router.delete('/:targetId/follow', protect, async (req, res) => {
  try {
    const { targetId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ success: false, message: 'Invalid targetId.' });
    }

    const myId = req.user._id;
    const [updatedMe, updatedTarget] = await Promise.all([
      User.findByIdAndUpdate(
        myId,
        { $pull: { following: targetId, followRequestsSent: targetId } },
        { new: true }
      ).select('following followRequestsSent'),
      User.findByIdAndUpdate(
        targetId,
        {
          $pull: {
            followers: myId,
            followRequests: myId,
            followRequestsReceived: myId,
          },
        },
        { new: true }
      ).select('followers followRequests followRequestsReceived'),
      Notification.deleteMany({ recipient: targetId, sender: myId, type: 'follow_request' }),
    ]);

    const unreadCount = await Notification.countDocuments({ recipient: targetId, isRead: false });
    const io = req.app.get('io');
    if (io && updatedTarget) {
      const pendingCount = Array.from(
        new Set([
          ...(updatedTarget.followRequests || []).map(String),
          ...(updatedTarget.followRequestsReceived || []).map(String),
        ])
      ).length;
      io.to(`user:${String(targetId)}`).emit('follow_updated', {
        targetUserId: String(targetId),
        followerId: String(myId),
        isFollowing: false,
        followersCount: updatedTarget.followers?.length || 0,
      });
      io.to(`user:${String(targetId)}`).emit('follow_request_received', {
        requesterId: String(myId),
        pendingCount,
        cancelled: true,
      });
      io.to(`user:${String(targetId)}`).emit('notifications_sync', {
        unreadCount,
        pendingCount,
      });
    }

    return res.status(200).json({
      success: true,
      followStatus: 'none',
      isFollowing: false,
      targetFollowersCount: updatedTarget?.followers?.length || 0,
      myFollowingCount: updatedMe?.following?.length || 0,
      myFollowingIds: (updatedMe?.following || []).map(String),
      myFollowRequestsSent: (updatedMe?.followRequestsSent || []).map(String),
    });
  } catch (error) {
    console.error('unfollowUser Error:', error);
    return res.status(500).json({ success: false, message: 'Server error unfollowing user.' });
  }
});

// =============================================================================
// @desc    Unified Profile + Scorecard view with strict Instagram privacy lock
// @route   GET /api/users/:userId/profile
// @access  Private
// =============================================================================
router.get('/:userId/profile', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const rawTarget = await User.findById(userId).select('-password').lean();
    if (!rawTarget || rawTarget.status === 'suspended') {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }

    const target = sanitizeAdminIdentity(rawTarget);
    const isSelf = String(req.user._id) === String(target._id);
    const isAdminViewer = req.user.role === 'admin';
    const isPriv = isTargetPrivate(target);
    const canView = canViewPrivateUser(req.user, target);
    const followStatus = getFollowStatus(req.user, target);
    const isFollowedBy =
      Array.isArray(req.user.followers) &&
      req.user.followers.some((id) => String(id) === String(target._id));
    const followersCount = Array.isArray(target.followers) ? target.followers.length : 0;
    const followingCount = Array.isArray(target.following) ? target.following.length : 0;

    if (!canView) {
      return res.status(200).json({
        success: true,
        isLocked: true,
        canViewDetails: false,
        canMessage: false,
        followStatus,
        profile: {
          _id: target._id,
          name: target.name,
          role: target.role,
          avatarUrl: target.avatarUrl || '',
          avatar: target.avatarUrl || '',
          gender: null,
          preferredWorkModes: [],
          isCareerRestart: false,
          hasEShramCard: false,
          unpaidDisputeStrikes: 0,
          performanceStats: { avgRating: 0, reviewCount: 0 },
          isPrivate: true,
          isPrivateAccount: true,
          followersCount,
          followingCount,
          followStatus,
          isFollowedBy,
          resumeUrl: '',
          resumeFileName: '',
          resumeUpdatedAt: null,
        },
        scorecard: null,
        recentPosts: [],
      });
    }

    let scorecard = null;
    if (target.role === 'worker' || target.role === 'student') {
      let completedApps = [];
      if (target.role === 'worker') {
        completedApps = await Application.find({
          worker: target._id,
          status: 'completed',
        })
          .populate('job', 'title requiredSkill dailyWage')
          .sort({ completedAt: -1, updatedAt: -1 })
          .lean();
      }
      scorecard = computePerformanceScorecard(target, completedApps);
    }

    const prefs = target.preferences || {};
    const hideContact = Boolean(prefs.privacyMode) && !isSelf && !isAdminViewer;
    const canWhatsApp =
      target.role !== 'admin' &&
      !hideContact &&
      (isSelf || isAdminViewer || prefs.allowDirectWhatsApp !== false);
    const canEmail =
      target.role !== 'admin' &&
      Boolean(target.email) &&
      !hideContact &&
      (isSelf || isAdminViewer || prefs.allowDirectEmail !== false);

    const dmPriv = target.dmPrivacy || 'public';
    const canMessage =
      isSelf || isAdminViewer || dmPriv === 'public' || followStatus === 'following';

    const recentPosts = await FeedPost.find({ author: target._id })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    const wp = target.workerProfile || {};

    return res.status(200).json({
      success: true,
      isLocked: false,
      canViewDetails: true,
      canMessage,
      followStatus,
      profile: {
        _id: target._id,
        name: target.name,
        role: target.role,
        avatarUrl: target.avatarUrl || '',
        avatar: target.avatarUrl || '',
        gender: getPublicGender(target),
        preferredWorkModes:
          target.role === 'admin'
            ? []
            : Array.isArray(target.preferredWorkModes)
              ? target.preferredWorkModes
              : [],
        isCareerRestart: target.role === 'admin' ? false : Boolean(target.isCareerRestart),
        hasEShramCard: target.role === 'admin' ? false : Boolean(target.hasEShramCard),
        bio: target.role === 'admin' ? 'Official JobMatch Platform Administrator' : target.bio || wp.bio || '',
        isPrivate: isPriv,
        isPrivateAccount: isPriv,
        dmPrivacy: dmPriv,
        followersCount,
        followingCount,
        followStatus,
        isFollowedBy,
        phone: canWhatsApp ? target.phone : null,
        email: canEmail ? target.email : '',
        canWhatsApp,
        canEmail,
        city: target.role === 'admin' ? '' : target.city || wp.city || '',
        pincode: target.role === 'admin' ? '' : target.pincode || wp.pincode || '',
        locationLabel: target.role === 'admin' ? '' : target.locationLabel || '',
        isAvailableNow: Boolean(
          target.isAvailableNow || wp.isAvailableNow || wp.availableToday
        ),
        workerProfile:
          target.role === 'worker'
            ? {
                workerType: wp.workerType || 'local',
                localTrades: Array.isArray(wp.localTrades) ? wp.localTrades : [],
                skills: Array.isArray(wp.skills) ? wp.skills : [],
                isVerifiedWorker: Boolean(wp.isVerifiedWorker),
                completedShiftsCount: Number(wp.completedShiftsCount) || 0,
                averageRating: Number(wp.averageRating) || 0,
                totalRatings: Number(wp.totalRatings) || 0,
                rateCard: getEffectiveRateCard(wp),
                voiceIntroUrl: target.voiceIntroUrl || wp.voiceIntroUrl || '',
                voiceIntroDuration: Number(target.voiceIntroDuration || wp.voiceIntroDuration || 0),
                workSamples: getEffectiveWorkSamples(wp),
                endorsements: getNormalizedEndorsements(wp),
                reliabilityScore: computeWorkerReliabilityScore(wp),
              }
            : null,
        employerProfile: target.role === 'employer' ? target.employerProfile || null : null,
        employerHouseholdType:
          target.role === 'employer'
            ? target.employerProfile?.employerHouseholdType || 'business'
            : '',
        employerSafetyStats: target.role === 'employer' ? target.employerSafetyStats || null : null,
        unpaidDisputeStrikes:
          target.role === 'admin' ? 0 : Number(target.unpaidDisputeStrikes || 0),
        performanceStats:
          target.role === 'admin'
            ? { avgRating: 0, reviewCount: 0 }
            : {
                avgRating: Number(target.performanceStats?.avgRating || 0),
                reviewCount: Number(target.performanceStats?.reviewCount || 0),
              },
        studentProfile: target.role === 'student' ? target.studentProfile || null : null,
        resumeUrl:
          target.role === 'student'
            ? target.resumeUrl || target.studentProfile?.codingProfiles?.resumeUrl || ''
            : '',
        resumeFileName: target.role === 'student' ? target.resumeFileName || '' : '',
        resumeUpdatedAt: target.role === 'student' ? target.resumeUpdatedAt || null : null,
        createdAt: target.createdAt,
      },
      scorecard,
      recentPosts,
    });
  } catch (error) {
    console.error('getUserProfile Error:', error);
    return res.status(500).json({ success: false, message: 'Server error loading user profile.' });
  }
});

module.exports = router;
