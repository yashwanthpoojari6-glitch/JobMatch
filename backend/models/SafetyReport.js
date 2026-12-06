const mongoose = require('mongoose');

const safetyReportSchema = new mongoose.Schema(
  {
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter ID is required.'],
      index: true,
    },
    reportedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reported user ID is required.'],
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
    reason: {
      type: String,
      enum: {
        values: [
          'harassment',
          'unsafe_location',
          'wage_theft',
          'fake_listing',
          'uncomfortable_behavior',
          'misleading_job',
          'other',
        ],
        message: '{VALUE} is not a valid safety report reason.',
      },
      required: [true, 'Report reason is required.'],
    },
    isSafetyCancel: {
      type: Boolean,
      default: false,
      index: true,
    },
    details: {
      type: String,
      trim: true,
      maxlength: [500, 'Details cannot exceed 500 characters.'],
      default: '',
    },
    blockUser: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['open', 'reviewed', 'resolved'],
      default: 'open',
      index: true,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Resolution note cannot exceed 300 characters.'],
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

safetyReportSchema.index({ reporterId: 1, reportedUserId: 1, status: 1 });
safetyReportSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('SafetyReport', safetyReportSchema);
