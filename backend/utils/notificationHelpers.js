const Notification = require('../models/Notification');
const {
  sanitizeAdminIdentity,
  isTargetPrivate,
  getFollowStatus,
} = require('./privacyHelpers');

/**
 * Serialize a Notification document (with populated or partial sender)
 * and compute live follow flags for the viewing user.
 */
const serializeNotification = (doc, viewerUser = null) => {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const rawSender = plain.sender && typeof plain.sender === 'object' ? plain.sender : null;
  const safeSender = rawSender ? sanitizeAdminIdentity(rawSender) : null;

  const viewerFollowersSet = new Set(
    (Array.isArray(viewerUser?.followers) ? viewerUser.followers : []).map(String)
  );

  const senderIdStr = safeSender?._id ? String(safeSender._id) : '';
  const viewerFollowStatus =
    viewerUser && safeSender
      ? getFollowStatus(viewerUser, safeSender)
      : 'none';
  const isFollowedBy =
    Boolean(senderIdStr) &&
    (viewerFollowersSet.has(senderIdStr) || plain.type === 'new_follower');

  return {
    _id: plain._id,
    type: plain.type,
    message: plain.message,
    referenceId: plain.referenceId || '',
    isRead: Boolean(plain.isRead),
    createdAt: plain.createdAt,
    viewerFollowStatus,
    isFollowedBy,
    sender: safeSender
      ? {
          _id: safeSender._id,
          name: safeSender.name,
          role: safeSender.role,
          avatarUrl: safeSender.avatarUrl || '',
          avatar: safeSender.avatarUrl || '',
          isPrivate: isTargetPrivate(safeSender),
        }
      : null,
  };
};

/**
 * Persist a Notification document and optionally emit a real-time
 * `new_notification` event to `user:<recipientId>`.
 */
const createAndEmitNotification = async ({
  io = null,
  recipientId,
  senderUser,
  type,
  message,
  referenceId = '',
  isRead = false,
  deduplicateFollowRequest = false,
  emit = true,
}) => {
  if (!recipientId || !senderUser?._id) return null;
  if (String(recipientId) === String(senderUser._id)) return null;

  const safeSender = sanitizeAdminIdentity(
    typeof senderUser.toObject === 'function' ? senderUser.toObject() : senderUser
  );

  if (deduplicateFollowRequest && type === 'follow_request') {
    await Notification.deleteMany({
      recipient: recipientId,
      sender: safeSender._id,
      type: 'follow_request',
    });
  }

  const created = await Notification.create({
    recipient: recipientId,
    sender: safeSender._id,
    type,
    message,
    referenceId: String(referenceId || ''),
    isRead: Boolean(isRead),
  });

  const unreadCount = await Notification.countDocuments({
    recipient: recipientId,
    isRead: false,
  });

  if (emit && io) {
    io.to(`user:${String(recipientId)}`).emit('new_notification', {
      notification: {
        _id: created._id,
        type: created.type,
        message: created.message,
        referenceId: created.referenceId,
        isRead: created.isRead,
        createdAt: created.createdAt,
        sender: {
          _id: safeSender._id,
          name: safeSender.name,
          role: safeSender.role,
          avatarUrl: safeSender.avatarUrl || '',
          isPrivate: isTargetPrivate(safeSender),
        },
      },
      unreadCount,
    });
  }

  return created;
};

module.exports = {
  serializeNotification,
  createAndEmitNotification,
};
