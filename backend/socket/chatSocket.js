const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');
const { corsOriginChecker } = require('../utils/corsConfig');

function initChatSocket(httpServer, app) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOriginChecker,
      credentials: true,
    },
  });

  // Map<userId, Set<socketId>> so multiple open browser tabs work seamlessly
  const onlineUsers = new Map();

  app.set('io', io);
  app.set('onlineUsers', onlineUsers);

  // JWT Socket Authentication Middleware
  io.use(async (socket, next) => {
    try {
      const rawAuthHeader = socket.handshake.headers?.authorization || '';
      const headerToken = rawAuthHeader.startsWith('Bearer ') ? rawAuthHeader.slice(7) : '';
      const token = socket.handshake.auth?.token || headerToken;

      if (!token || token === 'undefined' || token === 'null') {
        return next(new Error('Authentication error: token required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name role status').lean();

      if (!user || user.status === 'suspended') {
        return next(new Error('Authentication error: user unauthorized'));
      }

      socket.userId = String(user._id);
      socket.userRole = user.role;
      return next();
    } catch {
      return next(new Error('Authentication error: invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);

    let socketSet = onlineUsers.get(userId);
    const isFirstTab = !socketSet || socketSet.size === 0;
    if (!socketSet) {
      socketSet = new Set();
      onlineUsers.set(userId, socketSet);
    }
    socketSet.add(socket.id);

    // Send current online user IDs to the newly connected client
    socket.emit('online_users_list', Array.from(onlineUsers.keys()));

    if (isFirstTab) {
      socket.broadcast.emit('user_online', { userId });
    }

    // Flush undelivered messages for this newly connected user and notify senders
    (async () => {
      try {
        const undelivered = await Message.find({
          receiver: userId,
          deliveredAt: null,
        })
          .select('sender conversationId')
          .lean();

        if (undelivered.length > 0) {
          const now = new Date();
          await Message.updateMany(
            { receiver: userId, deliveredAt: null },
            { $set: { deliveredAt: now } }
          );

          const convsBySender = new Map();
          for (const item of undelivered) {
            const senderId = String(item.sender);
            if (!convsBySender.has(senderId)) convsBySender.set(senderId, new Set());
            convsBySender.get(senderId).add(String(item.conversationId));
          }

          for (const [senderId, convSet] of convsBySender.entries()) {
            io.to(`user:${senderId}`).emit('messages_delivered', {
              receiverId: userId,
              deliveredAt: now,
              conversationIds: Array.from(convSet),
            });
          }
        }
      } catch (err) {
        console.error('Socket delivery flush error:', err);
      }
    })();

    socket.on('typing', ({ toUserId, conversationId } = {}) => {
      if (!toUserId || !conversationId) return;
      io.to(`user:${String(toUserId)}`).emit('typing', {
        fromUserId: userId,
        conversationId: String(conversationId),
      });
    });

    socket.on('stop_typing', ({ toUserId, conversationId } = {}) => {
      if (!toUserId || !conversationId) return;
      io.to(`user:${String(toUserId)}`).emit('stop_typing', {
        fromUserId: userId,
        conversationId: String(conversationId),
      });
    });

    socket.on('disconnect', () => {
      const set = onlineUsers.get(userId);
      if (!set) return;
      set.delete(socket.id);
      if (set.size === 0) {
        onlineUsers.delete(userId);
        io.emit('user_offline', { userId });
      }
    });
  });

  return { io, onlineUsers };
}

module.exports = { initChatSocket };
