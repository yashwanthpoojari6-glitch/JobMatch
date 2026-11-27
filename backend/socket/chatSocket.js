const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');
const { corsOriginChecker } = require('../utils/corsConfig');
const { isTargetPrivate, canViewPrivateUser } = require('../utils/privacyHelpers');

function cleanCityRoom(city) {
  return typeof city === 'string' ? city.trim().toLowerCase() : '';
}

function cleanPincodeRoom(pincode) {
  return typeof pincode === 'string' ? pincode.trim() : '';
}

function initChatSocket(httpServer, app) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOriginChecker,
      credentials: true,
    },
  });

  // Map<userId, Set<socketId>> so multiple open browser tabs work seamlessly
  const onlineUsers = new Map();

  const syncWorkerRadarRooms = (userId, { isAvailableNow, city, pincode } = {}) => {
    const socketSet = onlineUsers.get(String(userId));
    if (!socketSet) return;

    const cleanCity = cleanCityRoom(city);
    const cleanPin = cleanPincodeRoom(pincode);

    for (const sockId of socketSet) {
      const sock = io.sockets.sockets.get(sockId);
      if (!sock) continue;

      for (const room of sock.rooms) {
        if (room.startsWith('city:') || room.startsWith('pincode:')) {
          sock.leave(room);
        }
      }

      if (isAvailableNow) {
        if (cleanCity) sock.join(`city:${cleanCity}`);
        if (cleanPin) sock.join(`pincode:${cleanPin}`);
      }

      sock.isAvailableNow = Boolean(isAvailableNow);
      sock.userCity = cleanCity;
      sock.userPincode = cleanPin;
    }
  };

  app.set('io', io);
  app.set('onlineUsers', onlineUsers);
  app.set('syncWorkerRadarRooms', syncWorkerRadarRooms);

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
      const user = await User.findById(decoded.id)
        .select(
          '_id name role status isAvailableNow city pincode workerProfile.isAvailableNow workerProfile.city workerProfile.pincode'
        )
        .lean();

      if (!user || user.status === 'suspended') {
        return next(new Error('Authentication error: user unauthorized'));
      }

      socket.userId = String(user._id);
      socket.userRole = user.role;
      socket.userCity = cleanCityRoom(user.city || user.workerProfile?.city || '');
      socket.userPincode = cleanPincodeRoom(user.pincode || user.workerProfile?.pincode || '');
      socket.isAvailableNow = Boolean(
        user.isAvailableNow || user.workerProfile?.isAvailableNow
      );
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

    // Join role-specific Shift Radar rooms
    if (socket.userRole === 'worker' && socket.isAvailableNow) {
      if (socket.userCity) socket.join(`city:${socket.userCity}`);
      if (socket.userPincode) socket.join(`pincode:${socket.userPincode}`);
    } else if (socket.userRole === 'employer' && socket.userCity) {
      socket.join(`employer_radar:${socket.userCity}`);
    }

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

    socket.on('sync_worker_radar', ({ isAvailableNow, city, pincode } = {}) => {
      if (socket.userRole !== 'worker') return;
      syncWorkerRadarRooms(userId, { isAvailableNow, city, pincode });
    });

    socket.on('join_employer_radar', ({ city } = {}) => {
      if (socket.userRole !== 'employer' && socket.userRole !== 'admin') return;
      for (const room of socket.rooms) {
        if (room.startsWith('employer_radar:')) {
          socket.leave(room);
        }
      }
      const cleanCity = cleanCityRoom(city);
      if (cleanCity) {
        socket.join(`employer_radar:${cleanCity}`);
      }
    });

    socket.on('typing', async ({ toUserId, conversationId } = {}) => {
      if (!toUserId || !conversationId) return;
      try {
        const target = await User.findById(toUserId)
          .select('_id role isPrivate isPrivateAccount dmPrivacy followers')
          .lean();
        if (
          target &&
          isTargetPrivate(target) &&
          !canViewPrivateUser({ _id: userId, role: socket.userRole }, target)
        ) {
          socket.emit('chat_error', {
            status: 403,
            code: 'PRIVATE_ACCOUNT',
            message: 'This account is private. Follow them to send messages.',
          });
          return;
        }
      } catch {
        return;
      }
      io.to(`user:${String(toUserId)}`).emit('typing', {
        fromUserId: userId,
        conversationId: String(conversationId),
      });
    });

    socket.on('send_message', async ({ toUserId } = {}) => {
      if (!toUserId) return;
      try {
        const target = await User.findById(toUserId)
          .select('_id role isPrivate isPrivateAccount dmPrivacy followers')
          .lean();
        if (
          target &&
          isTargetPrivate(target) &&
          !canViewPrivateUser({ _id: userId, role: socket.userRole }, target)
        ) {
          socket.emit('chat_error', {
            status: 403,
            code: 'PRIVATE_ACCOUNT',
            message: 'This account is private. Follow them to send messages.',
          });
        }
      } catch {
        // ignore invalid id
      }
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
