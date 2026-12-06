const mongoose = require('mongoose');

const WORKER_STUDENT_REVIEW_TAGS = [
  'punctual',
  'quality_work',
  'good_communication',
  'professional',
  'fast_learner',
];

const EMPLOYER_REVIEW_TAGS = [
  'on_time_pay',
  'clear_instructions',
  'respectful',
  'safe_workplace',
];

const ALL_REVIEW_TAGS = [...WORKER_STUDENT_REVIEW_TAGS, ...EMPLOYER_REVIEW_TAGS];

const performanceReviewSchema = new mongoose.Schema(
  {
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    revieweeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewerRole: {
      type: String,
      enum: ['employer', 'worker', 'student'],
      required: true,
    },
    revieweeRole: {
      type: String,
      enum: ['worker', 'student', 'employer'],
      required: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      default: null,
    },
    shiftId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UrgentShift',
      default: null,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    tags: [
      {
        type: String,
        enum: ALL_REVIEW_TAGS,
      },
    ],
    comment: {
      type: String,
      trim: true,
      maxlength: [300, 'Comment cannot exceed 300 characters.'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

performanceReviewSchema.index(
  { reviewerId: 1, revieweeId: 1, applicationId: 1 },
  {
    unique: true,
    partialFilterExpression: { applicationId: { $type: 'objectId' } },
  }
);

performanceReviewSchema.index(
  { reviewerId: 1, revieweeId: 1, shiftId: 1 },
  {
    unique: true,
    partialFilterExpression: { shiftId: { $type: 'objectId' } },
  }
);

const PerformanceReview = mongoose.model('PerformanceReview', performanceReviewSchema);
PerformanceReview.WORKER_STUDENT_REVIEW_TAGS = WORKER_STUDENT_REVIEW_TAGS;
PerformanceReview.EMPLOYER_REVIEW_TAGS = EMPLOYER_REVIEW_TAGS;

module.exports = PerformanceReview;
