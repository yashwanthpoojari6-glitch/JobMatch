const mongoose = require('mongoose');
const User = require('../models/User');
const { serializeUser } = require('../utils/profileHelpers');

// =============================================================================
// @desc    Instagram-style people search with live followStatus & privacy info
// @route   GET /api/social/search?q=
// @access  Private
// =============================================================================
const searchPeople = async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = {
      _id: { $ne: req.user._id },
      status: 'active',
    };

    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { role: regex },
        { 'workerProfile.localTrades': regex },
        { 'workerProfile.skills': regex },
        { 'employerProfile.companyName': regex },
        { 'studentProfile.college': regex },
      ];
    }

    const limitNum = q ? 15 : 8;
    const rawUsers = await User.find(filter)
      .select(
        '_id name role avatarUrl isPrivateAccount followers workerProfile.isVerifiedWorker workerProfile.localTrades employerProfile.companyName studentProfile.college'
      )
      .sort({ updatedAt: -1 })
      .limit(limitNum)
      .lean();

    const myFollowingSet = new Set(
      (Array.isArray(req.user.following) ? req.user.following : []).map((id) => String(id))
    );
    const myRequestedSet = new Set(
      (Array.isArray(req.user.followRequestsSent) ? req.user.followRequestsSent : []).map((id) =>
        String(id)
      )
    );
    const myFollowersSet = new Set(
      (Array.isArray(req.user.followers) ? req.user.followers : []).map((id) => String(id))
    );

    const users = rawUsers.map((u) => {
      const uid = String(u._id);
      const followStatus = myFollowingSet.has(uid)
        ? 'following'
        : myRequestedSet.has(uid)
          ? 'requested'
          : 'none';
      const trades = Array.isArray(u.workerProfile?.localTrades)
        ? u.workerProfile.localTrades
        : [];
      return {
        _id: u._id,
        name: u.name,
        role: u.role,
        avatarUrl: u.avatarUrl || '',
        isPrivateAccount: Boolean(u.isPrivateAccount),
        followersCount: Array.isArray(u.followers) ? u.followers.length : 0,
        followStatus,
        isFollowedBy: myFollowersSet.has(uid),
        workerProfile: u.workerProfile
          ? {
              isVerifiedWorker: Boolean(u.workerProfile.isVerifiedWorker),
              trades,
              localTrades: trades,
            }
          : undefined,
        employerProfile: u.employerProfile,
        studentProfile: u.studentProfile,
      };
    });

    res.status(200).json({ success: true, users });
  } catch (error) {
    console.error('searchPeople Error:', error);
    res.status(500).json({ success: false, message: 'Server error searching people.' });
  }
};

// =============================================================================
// @desc    Instagram-style Follow / Cancel Request / Request / Unfollow
// @route   POST /api/social/follow/:targetUserId
// @access  Private
// =============================================================================
const toggleFollow = async (req, res) => {
  try {
    const { targetUserId } = req.params;
    if (!targetUserId || !mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({ success: false, message: 'Invalid targetUserId.' });
    }

    const myId = req.user._id;
    if (String(myId) === String(targetUserId)) {
      return res.status(400).json({ success: false, message: 'Cannot follow yourself.' });
    }

    const target = await User.findById(targetUserId).select(
      '_id name followers dmPrivacy isPrivateAccount followRequestsReceived'
    );
    if (!target) {
      return res.status(404).json({ success: false, message: 'Target user not found.' });
    }

    const alreadyFollowing =
      Array.isArray(req.user.following) &&
      req.user.following.some((id) => String(id) === String(targetUserId));

    const alreadyRequested =
      (Array.isArray(req.user.followRequestsSent) &&
        req.user.followRequestsSent.some((id) => String(id) === String(targetUserId))) ||
      (Array.isArray(target.followRequestsReceived) &&
        target.followRequestsReceived.some((id) => String(id) === String(myId)));

    const io = req.app.get('io');
    let followStatus = 'none';
    let updatedMe;
    let updatedTarget;

    if (alreadyFollowing) {
      // Case A: Unfollow
      [updatedMe, updatedTarget] = await Promise.all([
        User.findByIdAndUpdate(
          myId,
          { $pull: { following: target._id } },
          { new: true }
        ).select('following followRequestsSent'),
        User.findByIdAndUpdate(
          target._id,
          { $pull: { followers: myId } },
          { new: true }
        ).select('followers followRequestsReceived'),
      ]);
      followStatus = 'none';

      if (io) {
        io.to(`user:${String(target._id)}`).emit('follow_updated', {
          targetUserId: String(target._id),
          followerId: String(myId),
          isFollowing: false,
          followersCount: updatedTarget?.followers?.length || 0,
        });
      }
    } else if (alreadyRequested) {
      // Case B: Cancel pending follow request
      [updatedMe, updatedTarget] = await Promise.all([
        User.findByIdAndUpdate(
          myId,
          { $pull: { followRequestsSent: target._id } },
          { new: true }
        ).select('following followRequestsSent'),
        User.findByIdAndUpdate(
          target._id,
          { $pull: { followRequestsReceived: myId } },
          { new: true }
        ).select('followers followRequestsReceived'),
      ]);
      followStatus = 'none';

      if (io) {
        io.to(`user:${String(target._id)}`).emit('follow_request_received', {
          requesterId: String(myId),
          pendingCount: updatedTarget?.followRequestsReceived?.length || 0,
          cancelled: true,
        });
      }
    } else if (target.isPrivateAccount) {
      // Case C: Private account -> Send follow request
      [updatedMe, updatedTarget] = await Promise.all([
        User.findByIdAndUpdate(
          myId,
          { $addToSet: { followRequestsSent: target._id } },
          { new: true }
        ).select('following followRequestsSent'),
        User.findByIdAndUpdate(
          target._id,
          { $addToSet: { followRequestsReceived: myId } },
          { new: true }
        ).select('followers followRequestsReceived'),
      ]);
      followStatus = 'requested';

      if (io) {
        io.to(`user:${String(target._id)}`).emit('follow_request_received', {
          requesterId: String(myId),
          requesterName: req.user.name,
          pendingCount: updatedTarget?.followRequestsReceived?.length || 0,
        });
      }
    } else {
      // Case D: Public account -> Instant follow
      [updatedMe, updatedTarget] = await Promise.all([
        User.findByIdAndUpdate(
          myId,
          { $addToSet: { following: target._id } },
          { new: true }
        ).select('following followRequestsSent'),
        User.findByIdAndUpdate(
          target._id,
          { $addToSet: { followers: myId } },
          { new: true }
        ).select('followers followRequestsReceived'),
      ]);
      followStatus = 'following';

      if (io) {
        io.to(`user:${String(target._id)}`).emit('follow_updated', {
          targetUserId: String(target._id),
          followerId: String(myId),
          isFollowing: true,
          followersCount: updatedTarget?.followers?.length || 0,
        });
      }
    }

    const isFollowing = followStatus === 'following';
    const myFollowingIds = (updatedMe?.following || []).map((id) => String(id));
    const myFollowRequestsSent = (updatedMe?.followRequestsSent || []).map((id) => String(id));
    const targetFollowersCount = updatedTarget?.followers?.length || 0;

    res.status(200).json({
      success: true,
      followStatus,
      isFollowing,
      targetFollowersCount,
      myFollowingCount: myFollowingIds.length,
      myFollowingIds,
      myFollowRequestsSent,
    });
  } catch (error) {
    console.error('toggleFollow Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating follow status.' });
  }
};

// =============================================================================
// @desc    Get incoming pending follow requests for logged-in user
// @route   GET /api/social/follow-requests
// @access  Private
// =============================================================================
const getFollowRequests = async (req, res) => {
  try {
    const me = await User.findById(req.user._id)
      .select('followRequestsReceived')
      .populate(
        'followRequestsReceived',
        '_id name role avatarUrl isPrivateAccount workerProfile.isVerifiedWorker workerProfile.localTrades employerProfile.companyName studentProfile.college'
      )
      .lean();

    const requests = (Array.isArray(me?.followRequestsReceived) ? me.followRequestsReceived : []).map(
      (u) => ({
        ...u,
        workerProfile: u.workerProfile
          ? {
              ...u.workerProfile,
              trades: u.workerProfile.localTrades || [],
            }
          : undefined,
      })
    );

    res.status(200).json({
      success: true,
      requests,
      count: requests.length,
    });
  } catch (error) {
    console.error('getFollowRequests Error:', error);
    res.status(500).json({ success: false, message: 'Server error loading follow requests.' });
  }
};

// =============================================================================
// @desc    Accept or Decline an incoming follow request
// @route   POST /api/social/follow-requests/:requesterId/respond
// @access  Private
// =============================================================================
const respondToFollowRequest = async (req, res) => {
  try {
    const { requesterId } = req.params;
    const { action } = req.body;

    if (!requesterId || !mongoose.Types.ObjectId.isValid(requesterId)) {
      return res.status(400).json({ success: false, message: 'Invalid requesterId.' });
    }
    if (action !== 'accept' && action !== 'decline') {
      return res.status(400).json({
        success: false,
        message: 'action must be either "accept" or "decline".',
      });
    }

    const myId = req.user._id;
    const requester = await User.findById(requesterId).select('_id name');
    if (!requester) {
      await User.findByIdAndUpdate(myId, { $pull: { followRequestsReceived: requesterId } });
      return res.status(404).json({ success: false, message: 'Requester user not found.' });
    }

    const meUpdate = { $pull: { followRequestsReceived: requester._id } };
    const reqUpdate = { $pull: { followRequestsSent: myId } };
    if (action === 'accept') {
      meUpdate.$addToSet = { followers: requester._id };
      reqUpdate.$addToSet = { following: myId };
    }

    const [updatedMe, updatedRequester] = await Promise.all([
      User.findByIdAndUpdate(myId, meUpdate, { new: true }).select(
        'followers followRequestsReceived'
      ),
      User.findByIdAndUpdate(requester._id, reqUpdate, { new: true }).select(
        'following followRequestsSent'
      ),
    ]);

    if (action === 'accept') {
      const io = req.app.get('io');
      if (io) {
        io.to(`user:${String(requester._id)}`).emit('follow_request_accepted', {
          accepterId: String(myId),
          accepterName: req.user.name,
          myFollowingIds: (updatedRequester?.following || []).map((id) => String(id)),
          myFollowRequestsSent: (updatedRequester?.followRequestsSent || []).map((id) =>
            String(id)
          ),
        });
      }
    }

    const remainingRequests = (updatedMe?.followRequestsReceived || []).map((id) => String(id));
    res.status(200).json({
      success: true,
      action,
      remainingCount: remainingRequests.length,
      followersCount: updatedMe?.followers?.length || 0,
      followRequestsReceived: remainingRequests,
    });
  } catch (error) {
    console.error('respondToFollowRequest Error:', error);
    res.status(500).json({ success: false, message: 'Server error responding to follow request.' });
  }
};

// =============================================================================
// @desc    Get Followers / Following network summary & preview list for a user
// @route   GET /api/social/:userId/network
// @access  Private
// =============================================================================
const getUserNetwork = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid userId.' });
    }

    const user = await User.findById(userId)
      .select('name role avatarUrl followers following dmPrivacy isPrivateAccount')
      .populate('followers', '_id name role avatarUrl')
      .populate('following', '_id name role avatarUrl')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const myIdStr = String(req.user._id);
    const followersList = Array.isArray(user.followers) ? user.followers : [];
    const followingList = Array.isArray(user.following) ? user.following : [];
    const isFollowing = followersList.some((f) => String(f._id) === myIdStr);

    res.status(200).json({
      success: true,
      followersCount: followersList.length,
      followingCount: followingList.length,
      isFollowing,
      dmPrivacy: user.dmPrivacy || 'public',
      isPrivateAccount: Boolean(user.isPrivateAccount),
      followers: followersList.slice(0, 50),
      following: followingList.slice(0, 50),
    });
  } catch (error) {
    console.error('getUserNetwork Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching network.' });
  }
};

// =============================================================================
// @desc    Update logged-in user's Direct Message privacy preference
// @route   PATCH /api/social/dm-privacy
// @access  Private
// =============================================================================
const updateDmPrivacy = async (req, res) => {
  try {
    const { dmPrivacy } = req.body;
    if (dmPrivacy !== 'public' && dmPrivacy !== 'followers_only') {
      return res.status(400).json({
        success: false,
        message: 'dmPrivacy must be either "public" or "followers_only".',
      });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { dmPrivacy } },
      { new: true, runValidators: true }
    ).select('dmPrivacy');

    res.status(200).json({
      success: true,
      dmPrivacy: updated?.dmPrivacy || dmPrivacy,
    });
  } catch (error) {
    console.error('updateDmPrivacy Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating DM privacy.' });
  }
};

// =============================================================================
// @desc    Toggle Account Privacy (Public <-> Private, auto-accept pending on Public)
// @route   PATCH /api/social/account-privacy
// @access  Private
// =============================================================================
const updateAccountPrivacy = async (req, res) => {
  try {
    const { isPrivateAccount } = req.body;
    if (typeof isPrivateAccount !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isPrivateAccount must be a boolean.',
      });
    }

    const myId = req.user._id;
    const current = await User.findById(myId).select('isPrivateAccount followRequestsReceived name');
    if (!current) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    let updatedMe;
    const pendingIds = Array.isArray(current.followRequestsReceived)
      ? current.followRequestsReceived
      : [];

    if (!isPrivateAccount && pendingIds.length > 0) {
      updatedMe = await User.findByIdAndUpdate(
        myId,
        {
          $set: { isPrivateAccount: false, followRequestsReceived: [] },
          $addToSet: { followers: { $each: pendingIds } },
        },
        { new: true }
      ).select('-password');

      await User.updateMany(
        { _id: { $in: pendingIds } },
        {
          $addToSet: { following: myId },
          $pull: { followRequestsSent: myId },
        }
      );

      const io = req.app.get('io');
      if (io) {
        for (const reqId of pendingIds) {
          io.to(`user:${String(reqId)}`).emit('follow_request_accepted', {
            accepterId: String(myId),
            accepterName: current.name,
          });
        }
      }
    } else {
      updatedMe = await User.findByIdAndUpdate(
        myId,
        { $set: { isPrivateAccount } },
        { new: true }
      ).select('-password');
    }

    res.status(200).json({
      success: true,
      isPrivateAccount: Boolean(updatedMe?.isPrivateAccount),
      user: serializeUser(updatedMe),
    });
  } catch (error) {
    console.error('updateAccountPrivacy Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating account privacy.' });
  }
};

module.exports = {
  searchPeople,
  toggleFollow,
  getFollowRequests,
  respondToFollowRequest,
  getUserNetwork,
  updateDmPrivacy,
  updateAccountPrivacy,
};
