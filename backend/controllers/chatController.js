const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');
const {
  sanitizeAdminIdentity,
  isTargetPrivate,
  canViewPrivateUser,
} = require('../utils/privacyHelpers');

const USER_SELECT =
  '_id name role avatarUrl dmPrivacy isPrivate isPrivateAccount followers blockedUsers workerProfile.localTrades workerProfile.isVerifiedWorker employerProfile.companyName studentProfile.college';

function getUnreadFromMap(unreadCounts, userId) {
  if (!unreadCounts) return 0;
  if (typeof unreadCounts.get === 'function') {
    return Number(unreadCounts.get(String(userId)) || 0);
  }
  return Number(unreadCounts[String(userId)] || 0);
}

function sanitizeParticipant(participant) {
  if (!participant || typeof participant !== 'object') return participant;
  const plain = sanitizeAdminIdentity(participant);
  delete plain.followers;
  delete plain.blockedUsers;
  return plain;
}

function computeChatPermissions(viewerUserOrId, viewerRole, otherParticipant) {
  const viewerIdStr = String(viewerUserOrId?._id || viewerUserOrId);
  const otherIdStr = String(otherParticipant?._id || otherParticipant || '');
  const effectiveRole = viewerRole || viewerUserOrId?.role || '';
  const dmPrivacy = otherParticipant?.dmPrivacy || 'public';
  const isPrivateAcc = isTargetPrivate(otherParticipant);
  const isFollowing =
    (Array.isArray(otherParticipant?.followers) &&
      otherParticipant.followers.some((id) => String(id) === viewerIdStr)) ||
    (Array.isArray(viewerUserOrId?.following) &&
      viewerUserOrId.following.some((id) => String(id) === otherIdStr));
  const viewerBlockedOther =
    Array.isArray(viewerUserOrId?.blockedUsers) &&
    viewerUserOrId.blockedUsers.some((id) => String(id) === otherIdStr);
  const otherBlockedViewer =
    Array.isArray(otherParticipant?.blockedUsers) &&
    otherParticipant.blockedUsers.some((id) => String(id) === viewerIdStr);
  const blockedByUser = Boolean(viewerBlockedOther || otherBlockedViewer);
  const canViewPriv = canViewPrivateUser(viewerUserOrId, otherParticipant);
  const blockedByPrivate = isPrivateAcc && !canViewPriv;
  const canMessage =
    !blockedByUser &&
    (effectiveRole === 'admin' || (!blockedByPrivate && (dmPrivacy === 'public' || isFollowing)));
  return { dmPrivacy, isPrivate: isPrivateAcc, isFollowing, blockedByPrivate, blockedByUser, canMessage };
}

function serializeConversation(convDoc, viewerUserOrId, onlineUsersMap) {
  const conv = convDoc.toObject ? convDoc.toObject() : { ...convDoc };
  const viewerStr = String(viewerUserOrId?._id || viewerUserOrId);
  const participantsRaw = Array.isArray(conv.participants) ? conv.participants : [];
  const otherRaw =
    participantsRaw.find((p) => String(p?._id || p) !== viewerStr) || participantsRaw[0] || null;
  const viewerParticipant = participantsRaw.find((p) => String(p?._id || p) === viewerStr);
  const viewerRole = viewerUserOrId?.role || viewerParticipant?.role || '';

  const { dmPrivacy, isFollowing, canMessage } = computeChatPermissions(
    viewerUserOrId,
    viewerRole,
    otherRaw
  );
  const otherParticipant = sanitizeParticipant(otherRaw);
  const participants = participantsRaw.map(sanitizeParticipant);
  const otherId = otherParticipant?._id ? String(otherParticipant._id) : '';

  return {
    _id: conv._id,
    participants,
    otherParticipant,
    lastMessageText: conv.lastMessageText || '',
    lastMessageSender: conv.lastMessageSender || null,
    lastMessageAt: conv.lastMessageAt || conv.updatedAt,
    unreadCount: getUnreadFromMap(conv.unreadCounts, viewerStr),
    isOnline: Boolean(otherId && onlineUsersMap && onlineUsersMap.has(otherId)),
    dmPrivacy,
    isFollowing,
    canMessage,
  };
}

// =============================================================================
// @desc    Search registered users to start a 1-on-1 chat
// @route   GET /api/chat/users?q=
// @access  Private
// =============================================================================
const searchChatUsers = async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = {
      _id: { $ne: req.user._id },
      role: { $ne: 'admin' },
      status: 'active',
    };

    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { 'workerProfile.localTrades': regex },
        { 'workerProfile.skills': regex },
        { 'employerProfile.companyName': regex },
        { 'studentProfile.college': regex },
      ];
    }

    const usersRaw = await User.find(filter)
      .select(USER_SELECT)
      .sort({ updatedAt: -1 })
      .limit(15)
      .lean();

    const onlineUsers = req.app.get('onlineUsers');
    const users = usersRaw.map((u) => {
      const { dmPrivacy, isFollowing, canMessage } = computeChatPermissions(
        req.user,
        req.user.role,
        u
      );
      const cleanUser = sanitizeParticipant(u);
      return {
        ...cleanUser,
        dmPrivacy,
        isFollowing,
        canMessage,
        isOnline: Boolean(onlineUsers && onlineUsers.has(String(u._id))),
      };
    });

    res.status(200).json({ success: true, users });
  } catch (error) {
    console.error('searchChatUsers Error:', error);
    res.status(500).json({ success: false, message: 'Server error searching users.' });
  }
};

// =============================================================================
// @desc    Get all 1-on-1 conversations for the logged-in user
// @route   GET /api/chat/conversations
// @access  Private
// =============================================================================
const getConversations = async (req, res) => {
  try {
    const onlineUsers = req.app.get('onlineUsers');
    const docs = await Conversation.find({ participants: req.user._id })
      .sort({ lastMessageAt: -1 })
      .populate('participants', USER_SELECT);

    const conversations = docs.map((doc) =>
      serializeConversation(doc, req.user, onlineUsers)
    );
    const totalUnread = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

    res.status(200).json({
      success: true,
      conversations,
      totalUnread,
    });
  } catch (error) {
    console.error('getConversations Error:', error);
    res.status(500).json({ success: false, message: 'Server error loading conversations.' });
  }
};

// =============================================================================
// @desc    Find or create a duplicate-free 1-on-1 conversation
// @route   POST /api/chat/conversations/start
// @access  Private
// =============================================================================
const startConversation = async (req, res) => {
  try {
    const { recipientId } = req.body;
    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ success: false, message: 'Valid recipientId is required.' });
    }

    if (String(recipientId) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'Cannot start a chat with yourself.' });
    }

    const recipient = await User.findById(recipientId).select(USER_SELECT).lean();
    if (!recipient) {
      return res.status(404).json({ success: false, message: 'Recipient user not found.' });
    }

    const { blockedByPrivate, blockedByUser, canMessage } = computeChatPermissions(
      req.user,
      req.user.role,
      recipient
    );
    if (blockedByUser || blockedByPrivate || !canMessage) {
      return res.status(403).json({
        success: false,
        code: blockedByUser ? 'USER_BLOCKED' : blockedByPrivate ? 'PRIVATE_ACCOUNT' : 'FOLLOW_REQUIRED',
        message: blockedByUser
          ? 'Messaging is blocked between these accounts for safety.'
          : blockedByPrivate
            ? 'This account is private. Follow them to send messages.'
            : `${recipient.role === 'admin' ? 'Admin' : recipient.name} only accepts direct messages from followers.`,
      });
    }

    const participantsKey = [String(req.user._id), String(recipientId)].sort().join('_');

    let conv = await Conversation.findOne({ participantsKey }).populate('participants', USER_SELECT);
    if (!conv) {
      try {
        conv = await Conversation.create({
          participants: [req.user._id, recipientId],
          participantsKey,
          unreadCounts: {
            [String(req.user._id)]: 0,
            [String(recipientId)]: 0,
          },
        });
        await conv.populate('participants', USER_SELECT);
      } catch (err) {
        if (err.code === 11000) {
          conv = await Conversation.findOne({ participantsKey }).populate('participants', USER_SELECT);
        } else {
          throw err;
        }
      }
    }

    const onlineUsers = req.app.get('onlineUsers');
    res.status(200).json({
      success: true,
      conversation: serializeConversation(conv, req.user, onlineUsers),
    });
  } catch (error) {
    console.error('startConversation Error:', error);
    res.status(500).json({ success: false, message: 'Server error starting conversation.' });
  }
};

// =============================================================================
// @desc    Get last 100 messages in a conversation & mark incoming read
// @route   GET /api/chat/conversations/:conversationId/messages
// @access  Private
// =============================================================================
const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversationId.' });
    }

    const conv = await Conversation.findById(conversationId);
    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    const myId = String(req.user._id);
    const isParticipant = conv.participants.some((id) => String(id) === myId);
    if (!isParticipant) {
      return res.status(403).json({ success: false, message: 'Not authorized for this conversation.' });
    }

    const recentDesc = await Message.find({
      conversationId,
      deletedFor: { $ne: req.user._id },
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const messages = recentDesc.reverse();

    const now = new Date();
    const [markResult] = await Promise.all([
      Message.updateMany(
        { conversationId, receiver: req.user._id, readAt: null },
        { $set: { readAt: now } }
      ),
      Message.updateMany(
        { conversationId, receiver: req.user._id, deliveredAt: null },
        { $set: { deliveredAt: now } }
      ),
    ]);

    const prevUnread = getUnreadFromMap(conv.unreadCounts, myId);
    if (prevUnread > 0 || (markResult.modifiedCount || 0) > 0) {
      conv.unreadCounts.set(myId, 0);
      await conv.save();

      const otherId = conv.participants.find((id) => String(id) !== myId);
      const io = req.app.get('io');
      if (io && otherId) {
        io.to(`user:${String(otherId)}`).emit('messages_read', {
          conversationId: String(conv._id),
          readerId: myId,
          readAt: now,
        });
      }
    }

    // Reflect readAt & deliveredAt on returned messages right away
    const normalized = messages.map((m) =>
      String(m.receiver) === myId
        ? { ...m, readAt: m.readAt || now, deliveredAt: m.deliveredAt || now }
        : m
    );

    res.status(200).json({ success: true, messages: normalized });
  } catch (error) {
    console.error('getMessages Error:', error);
    res.status(500).json({ success: false, message: 'Server error loading messages.' });
  }
};

// =============================================================================
// @desc    Send a 1-on-1 message and emit real-time Socket.IO event
// @route   POST /api/chat/conversations/:conversationId/messages
// @access  Private
// =============================================================================
const sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversationId.' });
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const preUploadedAudioUrl =
      typeof req.body?.voiceNoteUrl === 'string' ? req.body.voiceNoteUrl.trim() : '';
    if (!text && !req.file && !preUploadedAudioUrl) {
      return res.status(400).json({
        success: false,
        message: 'Message text or media attachment is required.',
      });
    }
    if (text.length > 2000) {
      return res.status(400).json({ success: false, message: 'Message cannot exceed 2000 characters.' });
    }

    const conv = await Conversation.findById(conversationId).populate('participants', USER_SELECT);
    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    const myId = String(req.user._id);
    const isParticipant = conv.participants.some((p) => String(p._id || p) === myId);
    if (!isParticipant) {
      return res.status(403).json({ success: false, message: 'Not authorized for this conversation.' });
    }

    const receiverDoc = conv.participants.find((p) => String(p._id || p) !== myId);
    const receiverId = receiverDoc?._id ? String(receiverDoc._id) : myId;

    const { blockedByPrivate, blockedByUser, canMessage } = computeChatPermissions(
      req.user,
      req.user.role,
      receiverDoc
    );
    if (blockedByUser || !canMessage) {
      return res.status(403).json({
        success: false,
        code: blockedByUser ? 'USER_BLOCKED' : blockedByPrivate ? 'PRIVATE_ACCOUNT' : 'FOLLOW_REQUIRED',
        message: blockedByUser
          ? 'Messaging is blocked between these accounts for safety.'
          : blockedByPrivate
            ? 'This account is private. Follow them to send messages.'
            : `${receiverDoc?.role === 'admin' ? 'Admin' : receiverDoc?.name || 'This user'} only accepts direct messages from followers.`,
      });
    }

    let mediaType = 'none';
    let messageType = 'text';
    let mediaUrl = '';
    let audioDuration = 0;

    if (req.file) {
      const mimeLower = String(req.file.mimetype || '').toLowerCase();
      const isAudio = mimeLower.startsWith('audio/') || req.body?.mediaType === 'audio';
      if (isAudio) {
        if (req.file.size > 5 * 1024 * 1024) {
          return res.status(400).json({
            success: false,
            message: 'Voice note cannot exceed 5 MB.',
          });
        }
        const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
          folder: 'jobmatch/voice',
          resourceType: 'video',
          isAudio: true,
        });
        mediaType = 'audio';
        messageType = 'audio';
        mediaUrl = uploaded.secureUrl;
        audioDuration = Math.min(
          300,
          Math.max(0, Math.round(Number(req.body?.audioDuration || req.body?.duration) || 0))
        );
      } else {
        const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
          folder: 'jobmatch/chat',
          resourceType: 'auto',
        });
        mediaType =
          mimeLower.startsWith('video/') || uploaded.resourceType === 'video'
            ? 'video'
            : 'image';
        messageType = mediaType;
        mediaUrl = uploaded.secureUrl;
      }
    } else if (preUploadedAudioUrl) {
      mediaType = 'audio';
      messageType = 'audio';
      mediaUrl = preUploadedAudioUrl;
      audioDuration = Math.min(
        300,
        Math.max(0, Math.round(Number(req.body?.audioDuration || req.body?.duration) || 0))
      );
    }

    const onlineUsers = req.app.get('onlineUsers');
    const deliveredAt = onlineUsers && onlineUsers.has(receiverId) ? new Date() : null;

    const msg = await Message.create({
      conversationId: conv._id,
      sender: req.user._id,
      receiver: receiverId,
      text,
      messageType,
      mediaType,
      mediaUrl,
      audioDuration,
      deliveredAt,
    });

    conv.lastMessageText = text
      ? text.slice(0, 120)
      : mediaType === 'audio'
        ? '🎤 Voice note'
        : mediaType === 'video'
          ? '🎥 Sent a video'
          : mediaType === 'image'
            ? '📷 Sent a photo'
            : '';
    conv.lastMessageSender = req.user._id;
    conv.lastMessageAt = msg.createdAt;
    const currentReceiverUnread = getUnreadFromMap(conv.unreadCounts, receiverId);
    conv.unreadCounts.set(receiverId, currentReceiverUnread + 1);
    await conv.save();

    const io = req.app.get('io');
    const msgPlain = msg.toObject();

    const receiverConv = serializeConversation(conv, receiverDoc || receiverId, onlineUsers);
    const senderConv = serializeConversation(conv, req.user, onlineUsers);

    if (io) {
      io.to(`user:${receiverId}`).emit('receive_message', {
        conversationId: String(conv._id),
        message: msgPlain,
        conversation: receiverConv,
      });
      io.to(`user:${myId}`).emit('receive_message', {
        conversationId: String(conv._id),
        message: msgPlain,
        conversation: senderConv,
      });
    }

    res.status(201).json({
      success: true,
      message: msgPlain,
      conversation: senderConv,
    });
  } catch (error) {
    console.error('sendMessage Error:', error);
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? error.message : 'Server error sending message.',
    });
  }
};

// =============================================================================
// @desc    Mark all incoming messages in a conversation as read
// @route   PATCH /api/chat/conversations/:conversationId/read
// @access  Private
// =============================================================================
const markConversationRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ success: false, message: 'Invalid conversationId.' });
    }

    const conv = await Conversation.findById(conversationId);
    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found.' });
    }

    const myId = String(req.user._id);
    const isParticipant = conv.participants.some((id) => String(id) === myId);
    if (!isParticipant) {
      return res.status(403).json({ success: false, message: 'Not authorized for this conversation.' });
    }

    const now = new Date();
    await Promise.all([
      Message.updateMany(
        { conversationId, receiver: req.user._id, readAt: null },
        { $set: { readAt: now } }
      ),
      Message.updateMany(
        { conversationId, receiver: req.user._id, deliveredAt: null },
        { $set: { deliveredAt: now } }
      ),
    ]);

    conv.unreadCounts.set(myId, 0);
    await conv.save();

    const otherId = conv.participants.find((id) => String(id) !== myId);
    const io = req.app.get('io');
    if (io && otherId) {
      io.to(`user:${String(otherId)}`).emit('messages_read', {
        conversationId: String(conv._id),
        readerId: myId,
        readAt: now,
      });
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('markConversationRead Error:', error);
    res.status(500).json({ success: false, message: 'Server error marking read.' });
  }
};

// =============================================================================
// @desc    Delete a chat message ("me" or "everyone") with real-time tombstone
// @route   DELETE /api/chat/messages/:messageId
// @access  Private
// =============================================================================
const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ success: false, message: 'Invalid messageId.' });
    }

    const scope = req.query.scope || req.body?.scope || 'me';
    if (scope !== 'me' && scope !== 'everyone') {
      return res.status(400).json({
        success: false,
        message: 'Invalid deletion scope. Use "me" or "everyone".',
      });
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }

    const myId = String(req.user._id);
    const isSender = String(msg.sender) === myId;
    const isReceiver = String(msg.receiver) === myId;
    if (!isSender && !isReceiver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this message.',
      });
    }

    if (scope === 'me') {
      await Message.findByIdAndUpdate(msg._id, {
        $addToSet: { deletedFor: req.user._id },
      });
      return res.status(200).json({
        success: true,
        scope: 'me',
        messageId: String(msg._id),
      });
    }

    // scope === 'everyone'
    if (!isSender) {
      return res.status(403).json({
        success: false,
        message: 'Only the sender can delete a message for everyone.',
      });
    }

    const oldMediaUrl = msg.mediaUrl;

    msg.deletedForEveryone = true;
    msg.deletedForEveryoneAt = new Date();
    msg.text = '';
    msg.messageType = 'text';
    msg.mediaType = 'none';
    msg.mediaUrl = '';
    msg.audioDuration = 0;
    await msg.save();

    if (oldMediaUrl) {
      deleteFromCloudinaryByUrl(oldMediaUrl);
    }

    const latest = await Message.findOne({ conversationId: msg.conversationId })
      .sort({ createdAt: -1 })
      .select('_id')
      .lean();
    const isLatest = Boolean(latest && String(latest._id) === String(msg._id));

    if (isLatest) {
      await Conversation.findByIdAndUpdate(msg.conversationId, {
        $set: { lastMessageText: '🚫 This message was deleted' },
      });
    }

    const io = req.app.get('io');
    if (io) {
      const payload = {
        conversationId: String(msg.conversationId),
        messageId: String(msg._id),
        deletedForEveryoneAt: msg.deletedForEveryoneAt,
        isLatest,
      };
      io.to(`user:${String(msg.sender)}`).emit('message_deleted_everyone', payload);
      io.to(`user:${String(msg.receiver)}`).emit('message_deleted_everyone', payload);
    }

    return res.status(200).json({
      success: true,
      scope: 'everyone',
      messageId: String(msg._id),
      message: msg.toObject(),
    });
  } catch (error) {
    console.error('deleteMessage Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting message.' });
  }
};

module.exports = {
  searchChatUsers,
  getConversations,
  startConversation,
  getMessages,
  sendMessage,
  markConversationRead,
  deleteMessage,
};
