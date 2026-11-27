const mongoose = require('mongoose');
const FeedPost = require('../models/FeedPost');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');
const {
  sanitizeAdminIdentity,
  isTargetPrivate,
  canViewPrivateUser,
  getFollowStatus,
} = require('../utils/privacyHelpers');
const { createAndEmitNotification } = require('../utils/notificationHelpers');

const ALLOWED_ROLES = new Set(['worker', 'employer', 'student', 'admin']);
const ALLOWED_TAGS = new Set(['general', 'work_showcase', 'hiring_update', 'project_demo', 'tips']);
const AUTHOR_POPULATE =
  'name role avatarUrl isPrivate isPrivateAccount dmPrivacy followers followRequests followRequestsReceived workerProfile.isVerifiedWorker workerProfile.localTrades employerProfile.companyName studentProfile.college';
const COMMENT_USER_POPULATE = 'name role avatarUrl';

function sanitizeFeedPost(post, viewer) {
  if (!post) return post;
  const rawAuthor = post.author && typeof post.author === 'object' ? post.author : null;
  const safeAuthor = rawAuthor ? sanitizeAdminIdentity(rawAuthor) : null;
  const isPriv = isTargetPrivate(safeAuthor);
  const canView = safeAuthor ? canViewPrivateUser(viewer, safeAuthor) : true;
  const followStatus = safeAuthor ? getFollowStatus(viewer, safeAuthor) : 'none';
  const dmPriv = safeAuthor?.dmPrivacy || 'public';
  const isSelf = Boolean(viewer?._id && safeAuthor?._id && String(viewer._id) === String(safeAuthor._id));
  const canMessage =
    viewer?.role === 'admin' ||
    isSelf ||
    (canView && (dmPriv === 'public' || followStatus === 'following'));
  const isFollowedByAuthor = Boolean(
    safeAuthor?._id &&
      Array.isArray(viewer?.followers) &&
      viewer.followers.some((id) => String(id) === String(safeAuthor._id))
  );

  if (safeAuthor) {
    delete safeAuthor.followers;
    delete safeAuthor.followRequests;
    delete safeAuthor.followRequestsReceived;
    safeAuthor.isPrivate = isPriv;
    safeAuthor.isPrivateAccount = isPriv;
    safeAuthor.isLocked = !canView;
    safeAuthor.canViewDetails = canView;
    safeAuthor.canMessage = canMessage;
    safeAuthor.followStatus = followStatus;
    safeAuthor.isFollowedBy = isFollowedByAuthor;
  }

  const safeComments = Array.isArray(post.comments)
    ? post.comments.map((c) => ({
        ...c,
        user: c.user && typeof c.user === 'object' ? sanitizeAdminIdentity(c.user) : c.user,
      }))
    : [];

  return {
    ...post,
    author: safeAuthor || post.author,
    comments: safeComments,
    isFollowingAuthor: followStatus === 'following',
    isFollowedByAuthor,
    followStatus,
    isAuthorPrivate: isPriv,
    canViewAuthor: canView,
    canMessageAuthor: canMessage,
  };
}

// =============================================================================
// @desc    Get paginated global community feed posts (with optional role filter)
// @route   GET /api/feed
// @access  Private — All authenticated roles
// =============================================================================
const getFeedPosts = async (req, res) => {
  try {
    const { role, followingOnly } = req.query;
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const skip = (pageNum - 1) * limitNum;

    const myFollowingIds = (Array.isArray(req.user?.following) ? req.user.following : []).map(
      (id) => String(id)
    );

    const filter = {};
    if (role && ALLOWED_ROLES.has(role)) {
      filter.authorRole = role;
    }
    if (followingOnly === 'true') {
      filter.author = { $in: Array.isArray(req.user?.following) ? req.user.following : [] };
    }

    const total = await FeedPost.countDocuments(filter);
    const posts = await FeedPost.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('author', AUTHOR_POPULATE)
      .populate('comments.user', COMMENT_USER_POPULATE)
      .lean();

    const enrichedPosts = posts
      .filter((post) => !post.author || canViewPrivateUser(req.user, post.author))
      .map((post) => sanitizeFeedPost(post, req.user));

    res.status(200).json({
      success: true,
      posts: enrichedPosts,
      myFollowingIds,
      page: pageNum,
      hasMore: skip + posts.length < total,
      total,
    });
  } catch (error) {
    console.error('getFeedPosts Error:', error);
    res.status(500).json({ success: false, message: 'Server error loading global feed.' });
  }
};

// =============================================================================
// @desc    Create a new global feed post (text, photo, or video)
// @route   POST /api/feed
// @access  Private — All authenticated roles
// =============================================================================
const createFeedPost = async (req, res) => {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const rawTag = req.body?.categoryTag;

    if (!content && !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please write a message or attach a photo or video.',
      });
    }

    if (content.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Post message cannot exceed 1000 characters.',
      });
    }

    let mediaType = 'none';
    let mediaUrl = '';
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'jobmatch/feed',
        resourceType: 'auto',
      });
      mediaType =
        req.file.mimetype.startsWith('video/') || uploaded.resourceType === 'video'
          ? 'video'
          : 'image';
      mediaUrl = uploaded.secureUrl;
    }
    const categoryTag = ALLOWED_TAGS.has(rawTag) ? rawTag : 'general';

    const created = await FeedPost.create({
      author: req.user._id,
      authorRole: req.user.role,
      content,
      categoryTag,
      mediaType,
      mediaUrl,
    });

    const post = await FeedPost.findById(created._id)
      .populate('author', AUTHOR_POPULATE)
      .populate('comments.user', COMMENT_USER_POPULATE)
      .lean();

    res.status(201).json({
      success: true,
      message: 'Post published to Global Feed!',
      post: sanitizeFeedPost(post, req.user),
    });
  } catch (error) {
    console.error('createFeedPost Error:', error);
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? error.message : 'Server error publishing post.',
    });
  }
};

// =============================================================================
// @desc    Toggle Like / Unlike on a feed post
// @route   POST /api/feed/:postId/like
// @access  Private — All authenticated roles
// =============================================================================
const toggleLikePost = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await FeedPost.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const uid = String(req.user._id);
    const alreadyLiked = post.likes.some((id) => String(id) === uid);

    if (alreadyLiked) {
      post.likes = post.likes.filter((id) => String(id) !== uid);
    } else {
      post.likes.push(req.user._id);
    }

    await post.save();

    if (!alreadyLiked && String(post.author) !== uid) {
      const senderName = req.user.role === 'admin' ? 'Admin' : req.user.name;
      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: post.author,
        senderUser: req.user,
        type: 'post_like',
        message: `${senderName} liked your post`,
        referenceId: String(post._id),
      });
    }

    res.status(200).json({
      success: true,
      postId: post._id,
      isLiked: !alreadyLiked,
      likesCount: post.likes.length,
      likes: post.likes,
    });
  } catch (error) {
    console.error('toggleLikePost Error:', error);
    res.status(500).json({ success: false, message: 'Server error toggling like.' });
  }
};

// =============================================================================
// @desc    Add a comment to a feed post
// @route   POST /api/feed/:postId/comments
// @access  Private — All authenticated roles
// =============================================================================
const addComment = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      return res.status(400).json({ success: false, message: 'Comment text is required.' });
    }
    if (text.length > 500) {
      return res.status(400).json({ success: false, message: 'Comment cannot exceed 500 characters.' });
    }

    const post = await FeedPost.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    post.comments.push({ user: req.user._id, text, createdAt: new Date() });
    await post.save();
    await post.populate('comments.user', COMMENT_USER_POPULATE);

    if (String(post.author) !== String(req.user._id)) {
      const senderName = req.user.role === 'admin' ? 'Admin' : req.user.name;
      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: post.author,
        senderUser: req.user,
        type: 'post_comment',
        message: `${senderName} commented on your post`,
        referenceId: String(post._id),
      });
    }

    res.status(201).json({
      success: true,
      comments: post.comments,
      commentsCount: post.comments.length,
    });
  } catch (error) {
    console.error('addComment Error:', error);
    res.status(500).json({ success: false, message: 'Server error adding comment.' });
  }
};

// =============================================================================
// @desc    Delete a feed post (author or Admin)
// @route   DELETE /api/feed/:postId
// @access  Private — Author or Admin
// =============================================================================
const deleteFeedPost = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await FeedPost.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const isAuthor = String(post.author) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this post.' });
    }

    if (post.mediaUrl) {
      deleteFromCloudinaryByUrl(post.mediaUrl);
    }

    await post.deleteOne();

    res.status(200).json({
      success: true,
      postId: post._id,
      message: 'Post deleted.',
    });
  } catch (error) {
    console.error('deleteFeedPost Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting post.' });
  }
};

// =============================================================================
// @desc    Delete a comment (comment author, post author, or Admin)
// @route   DELETE /api/feed/:postId/comments/:commentId
// @access  Private — Comment Author, Post Author, or Admin
// =============================================================================
const deleteComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await FeedPost.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found.' });
    }

    const uid = String(req.user._id);
    const isCommentAuthor = String(comment.user) === uid;
    const isPostAuthor = String(post.author) === uid;
    const isAdmin = req.user.role === 'admin';

    if (!isCommentAuthor && !isPostAuthor && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this comment.' });
    }

    post.comments = post.comments.filter((c) => String(c._id) !== String(commentId));
    await post.save();
    await post.populate('comments.user', COMMENT_USER_POPULATE);

    res.status(200).json({
      success: true,
      comments: post.comments,
      commentsCount: post.comments.length,
    });
  } catch (error) {
    console.error('deleteComment Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting comment.' });
  }
};

module.exports = {
  getFeedPosts,
  createFeedPost,
  toggleLikePost,
  addComment,
  deleteFeedPost,
  deleteComment,
};
