const express = require('express');
const router = express.Router();
const {
  submitFeedback,
  getAllFeedback,
  updateFeedbackStatus,
  deleteFeedback,
} = require('../controllers/feedbackController');
const { protect, authorize } = require('../middleware/authMiddleware');

// POST   /api/feedback            — Worker & Employer feedback submission
router.post('/', protect, authorize('worker', 'employer', 'student'), submitFeedback);

// GET    /api/feedback            — Admin-only feedback list with filters
router.get('/', protect, authorize('admin'), getAllFeedback);

// PATCH  /api/feedback/:id/status — Admin-only status update (unread|reviewed|resolved)
router.patch('/:id/status', protect, authorize('admin'), updateFeedbackStatus);

// DELETE /api/feedback/:id        — Admin-only permanent deletion
router.delete('/:id', protect, authorize('admin'), deleteFeedback);

module.exports = router;
