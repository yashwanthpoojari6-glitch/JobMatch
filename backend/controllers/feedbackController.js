const Feedback = require('../models/Feedback');

// =============================================================================
// submitFeedback — Submit new user feedback / bug report
// =============================================================================
// Method: POST /api/feedback
// Access: Protected (Worker, Employer only)
// =============================================================================
const submitFeedback = async (req, res) => {
  try {
    const { subject, message, category } = req.body;

    if (!subject || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Subject is required.',
      });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Feedback message is required.',
      });
    }

    const validCategories = [
      'Suggestion',
      'Bug Report',
      'App Experience',
      'Safety & Trust',
      'Other',
    ];

    const feedbackCategory =
      category && validCategories.includes(category) ? category : 'Suggestion';

    // Strictly enforce userRole from server-side authenticated session
    await Feedback.create({
      user: req.user._id,
      userRole: req.user.role,
      category: feedbackCategory,
      subject: subject.trim(),
      message: message.trim(),
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you! Your feedback has been sent directly to the admin.',
    });
  } catch (error) {
    console.error('SubmitFeedback Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit feedback. Please try again.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// =============================================================================
// getAllFeedback — Retrieve all feedback submissions with filters & unread count
// =============================================================================
// Method: GET /api/feedback
// Access: Protected (Admin only)
// =============================================================================
const getAllFeedback = async (req, res) => {
  try {
    const { status, category } = req.query;
    const filter = {};

    if (status && ['unread', 'reviewed', 'resolved'].includes(status)) {
      filter.status = status;
    }

    if (
      category &&
      [
        'Suggestion',
        'Bug Report',
        'App Experience',
        'Safety & Trust',
        'Other',
      ].includes(category)
    ) {
      filter.category = category;
    }

    const [feedback, unreadCount] = await Promise.all([
      Feedback.find(filter)
        .populate('user', 'name phone role status')
        .sort({ createdAt: -1 }),
      Feedback.countDocuments({ status: 'unread' }),
    ]);

    return res.status(200).json({
      success: true,
      count: feedback.length,
      unreadCount,
      data: feedback,
    });
  } catch (error) {
    console.error('GetAllFeedback Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve feedback.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// =============================================================================
// updateFeedbackStatus — Update feedback review status
// =============================================================================
// Method: PATCH /api/feedback/:id/status
// Access: Protected (Admin only)
// =============================================================================
const updateFeedbackStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !['unread', 'reviewed', 'resolved'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be unread, reviewed, or resolved.',
      });
    }

    const updated = await Feedback.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    ).populate('user', 'name phone role status');

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Feedback entry not found.',
      });
    }

    const unreadCount = await Feedback.countDocuments({ status: 'unread' });

    return res.status(200).json({
      success: true,
      message: `Feedback status marked as ${status}.`,
      unreadCount,
      data: updated,
    });
  } catch (error) {
    console.error('UpdateFeedbackStatus Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update feedback status.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// =============================================================================
// deleteFeedback — Permanently delete a feedback item
// =============================================================================
// Method: DELETE /api/feedback/:id
// Access: Protected (Admin only)
// =============================================================================
const deleteFeedback = async (req, res) => {
  try {
    const { id } = req.params;

    const feedback = await Feedback.findByIdAndDelete(id);

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback entry not found.',
      });
    }

    const unreadCount = await Feedback.countDocuments({ status: 'unread' });

    return res.status(200).json({
      success: true,
      message: 'Feedback entry permanently deleted.',
      unreadCount,
    });
  } catch (error) {
    console.error('DeleteFeedback Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete feedback.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

module.exports = {
  submitFeedback,
  getAllFeedback,
  updateFeedbackStatus,
  deleteFeedback,
};
