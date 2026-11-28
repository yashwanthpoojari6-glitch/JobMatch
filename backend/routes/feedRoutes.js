const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { handleFeedUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const {
  getFeedPosts,
  createFeedPost,
  toggleLikePost,
  addComment,
  deleteFeedPost,
  deleteComment,
} = require('../controllers/feedController');

router.get('/', protect, getFeedPosts);
router.post('/', protect, uploadLimiter, handleFeedUpload, createFeedPost);
router.post('/:postId/like', protect, toggleLikePost);
router.post('/:postId/comments', protect, addComment);
router.delete('/:postId', protect, deleteFeedPost);
router.delete('/:postId/comments/:commentId', protect, deleteComment);

module.exports = router;
