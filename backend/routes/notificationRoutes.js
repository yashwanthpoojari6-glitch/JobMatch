const express = require('express');
const mongoose = require('mongoose');
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const Notification = require('../models/Notification');
const {
  sanitizeAdminIdentity,
  isTargetPrivate,
  getFollowStatus,
} = require('../utils/privacyHelpers');
const { serializeNotification } = require('../utils/notificationHelpers');

const router = express.Router();

// =============================================================================
// @desc    Get notifications + pending follow requests + unread count
// @route   GET /api/notifications
// @access  Private
// =============================================================================
router.get('/', protect, async (req, res) => {
  try {
    const myId = req.user._id;
    const viewer = await User.findById(myId)
      .select('followers following followRequests followRequestsReceived followRequestsSent')
      .lean();

    const mergedReqIds = Array.from(
      new Set([
        ...(Array.isArray(viewer?.followRequests) ? viewer.followRequests.map(String) : []),
        ...(Array.isArray(viewer?.followRequestsReceived)
          ? viewer.followRequestsReceived.map(String)
          : []),
      ])
    ).filter((id) => mongoose.Types.ObjectId.isValid(id));

    const [rawNotifications, rawRequesters, unreadCount] = await Promise.all([
      Notification.find({ recipient: myId })
        .sort({ createdAt: -1 })
        .limit(60)
        .populate(
          'sender',
          '_id name role avatarUrl isPrivate isPrivateAccount followers followRequests followRequestsReceived'
        )
        .lean(),
      mergedReqIds.length > 0
        ? User.find({ _id: { $in: mergedReqIds }, status: 'active' })
            .select(
              '_id name role avatarUrl isPrivate isPrivateAccount followers followRequests followRequestsReceived workerProfile.localTrades employerProfile.companyName studentProfile.college'
            )
            .lean()
        : [],
      Notification.countDocuments({ recipient: myId, isRead: false }),
    ]);

    const viewerFollowersSet = new Set(
      (Array.isArray(viewer?.followers) ? viewer.followers : []).map(String)
    );

    const notifications = rawNotifications
      .filter((doc) => doc.sender)
      .map((doc) => serializeNotification(doc, viewer));

    const followRequests = rawRequesters.map((raw) => {
      const safe = sanitizeAdminIdentity(raw);
      const idStr = String(safe._id);
      return {
        _id: safe._id,
        name: safe.name,
        role: safe.role,
        avatarUrl: safe.avatarUrl || '',
        avatar: safe.avatarUrl || '',
        isPrivate: isTargetPrivate(safe),
        viewerFollowStatus: getFollowStatus(viewer, safe),
        isFollowedBy: viewerFollowersSet.has(idStr),
        workerProfile: safe.workerProfile
          ? { trades: safe.workerProfile.localTrades || [] }
          : undefined,
        employerProfile: safe.employerProfile,
        studentProfile: safe.studentProfile,
      };
    });

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
      followRequests,
      pendingRequestsCount: followRequests.length,
    });
  } catch (error) {
    console.error('getNotifications Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error loading notifications.',
    });
  }
});

// =============================================================================
// @desc    Mark all unread notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Private
// =============================================================================
router.patch('/read-all', protect, async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    return res.status(200).json({
      success: true,
      unreadCount: 0,
    });
  } catch (error) {
    console.error('readAllNotifications Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error marking notifications as read.',
    });
  }
});

// =============================================================================
// @desc    Mark a single notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private
// =============================================================================
router.patch('/:id/read', protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }

    await Notification.updateOne(
      { _id: id, recipient: req.user._id },
      { $set: { isRead: true } }
    );

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error('readNotification Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error marking notification as read.',
    });
  }
});

module.exports = router;
