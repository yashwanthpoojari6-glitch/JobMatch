const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { handleChatMediaUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const {
  searchChatUsers,
  getConversations,
  startConversation,
  getMessages,
  sendMessage,
  markConversationRead,
  deleteMessage,
} = require('../controllers/chatController');

router.use(protect);

router.get('/users', searchChatUsers);
router.get('/conversations', getConversations);
router.post('/conversations/start', startConversation);
router.get('/conversations/:conversationId/messages', getMessages);
router.post('/conversations/:conversationId/messages', uploadLimiter, handleChatMediaUpload, sendMessage);
router.patch('/conversations/:conversationId/read', markConversationRead);
router.delete('/messages/:messageId', deleteMessage);

module.exports = router;
