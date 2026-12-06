const mongoose = require('mongoose');

const employerSafetyReviewSchema = new mongoose.Schema(
  {
    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employer ID is required.'],
      index: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewer ID is required.'],
      index: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobPost',
      default: null,
    },
    shiftId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UrgentShift',
      default: null,
    },
    rating: {
      type: Number,
      required: [true, 'Safety rating (1-5) is required.'],
      min: [1, 'Rating must be at least 1.'],
      max: [5, 'Rating cannot exceed 5.'],
    },
    safeEnvironment: {
      type: Boolean,
      default: true,
    },
    respectfulBehavior: {
      type: Boolean,
      default: true,
    },
    onTimePayment: {
      type: Boolean,
      default: true,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [300, 'Comment cannot exceed 300 characters.'],
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

employerSafetyReviewSchema.index(
  { reviewerId: 1, employerId: 1, jobId: 1 },
  { unique: true, partialFilterExpression: { jobId: { $type: 'objectId' } } }
);

employerSafetyReviewSchema.index(
  { reviewerId: 1, employerId: 1, shiftId: 1 },
  { unique: true, partialFilterExpression: { shiftId: { $type: 'objectId' } } }
);

module.exports = mongoose.model('EmployerSafetyReview', employerSafetyReviewSchema);
