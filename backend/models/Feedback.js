const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
    },
    userRole: {
      type: String,
      enum: {
        values: ['worker', 'employer'],
        message: 'userRole must be either worker or employer.',
      },
      required: [true, 'userRole is required.'],
    },
    category: {
      type: String,
      enum: {
        values: [
          'Suggestion',
          'Bug Report',
          'App Experience',
          'Safety & Trust',
          'Other',
        ],
        message: 'Invalid feedback category.',
      },
      default: 'Suggestion',
    },
    subject: {
      type: String,
      required: [true, 'Subject is required.'],
      trim: true,
      maxlength: [120, 'Subject cannot exceed 120 characters.'],
    },
    message: {
      type: String,
      required: [true, 'Message is required.'],
      trim: true,
      maxlength: [1500, 'Message cannot exceed 1500 characters.'],
    },
    status: {
      type: String,
      enum: {
        values: ['unread', 'reviewed', 'resolved'],
        message: 'Status must be unread, reviewed, or resolved.',
      },
      default: 'unread',
    },
  },
  {
    timestamps: true,
  }
);

// Index to support sorting by most recent and filtering by status/category
feedbackSchema.index({ status: 1, createdAt: -1 });
feedbackSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
