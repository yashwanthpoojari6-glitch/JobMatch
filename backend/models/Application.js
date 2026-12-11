const mongoose = require('mongoose');

// =============================================================================
// Offer History & Negotiation Sub-Schemas
// =============================================================================
const PAY_UNITS = ['per_day', 'per_hour', 'per_shift', 'per_month', 'fixed'];

const offerHistoryItemSchema = new mongoose.Schema(
  {
    actorRole: {
      type: String,
      enum: ['applicant', 'employer'],
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    proposedPay: {
      type: Number,
      default: null,
    },
    payUnit: {
      type: String,
      enum: PAY_UNITS,
      default: 'per_day',
    },
    proposedTimeWindow: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    proposedStartDate: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    customTerms: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    action: {
      type: String,
      enum: ['proposed', 'updated', 'countered', 'accepted', 'declined'],
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// =============================================================================
// Application Schema
// Tracks a worker's application to a specific job post, along with the
// employer reference for efficient querying from the employer's dashboard.
// =============================================================================
const applicationSchema = new mongoose.Schema(
  {
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Worker reference is required.'],
      index: true,
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobPost',
      required: [true, 'Job reference is required.'],
      index: true,
    },
    employer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employer reference is required.'],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'shortlisted', 'accepted', 'rejected', 'completed', 'cancelled_safety'],
        message: '{VALUE} is not a valid application status.',
      },
      default: 'pending',
    },
    safetyCancelled: {
      type: Boolean,
      default: false,
    },
    safetyCancelReason: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    safetyCancelledAt: {
      type: Date,
      default: null,
    },
    coverNote: {
      type: String,
      trim: true,
      maxlength: [1000, 'Cover note cannot exceed 1000 characters.'],
      default: '',
    },
    voiceNoteUrl: {
      type: String,
      trim: true,
      default: '',
    },
    voiceNoteDuration: {
      type: Number,
      default: 0,
      min: 0,
      max: 120,
    },
    resumeUrl: {
      type: String,
      trim: true,
      default: '',
    },
    resumeFileName: {
      type: String,
      trim: true,
      maxlength: 180,
      default: '',
    },
    negotiation: {
      hasCustomOffer: {
        type: Boolean,
        default: false,
      },
      proposedPay: {
        type: Number,
        default: null,
        min: [1, 'Proposed pay must be positive.'],
      },
      payUnit: {
        type: String,
        enum: PAY_UNITS,
        default: 'per_day',
      },
      proposedTimeWindow: {
        type: String,
        trim: true,
        maxlength: [100, 'Time window cannot exceed 100 characters.'],
        default: '',
      },
      proposedStartDate: {
        type: String,
        trim: true,
        maxlength: [60, 'Start date cannot exceed 60 characters.'],
        default: '',
      },
      customTerms: {
        type: String,
        trim: true,
        maxlength: [400, 'Custom terms cannot exceed 400 characters.'],
        default: '',
      },
      negotiationStatus: {
        type: String,
        enum: ['none', 'pending_employer', 'pending_applicant', 'accepted', 'declined'],
        default: 'none',
      },
      lastUpdatedBy: {
        type: String,
        enum: ['applicant', 'employer', ''],
        default: '',
      },
      declineReason: {
        type: String,
        trim: true,
        maxlength: [300, 'Decline reason cannot exceed 300 characters.'],
        default: '',
      },
      agreedTerms: {
        pay: { type: Number, default: null },
        payUnit: { type: String, enum: PAY_UNITS, default: 'per_day' },
        timeWindow: { type: String, trim: true, maxlength: 100, default: '' },
        startDate: { type: String, trim: true, maxlength: 60, default: '' },
        terms: { type: String, trim: true, maxlength: 400, default: '' },
        agreedAt: { type: Date, default: null },
      },
      offerHistory: {
        type: [offerHistoryItemSchema],
        default: [],
      },
    },
    pairWork: {
      isPairApplication: {
        type: Boolean,
        default: false,
      },
      partnerName: {
        type: String,
        trim: true,
        maxlength: 80,
        default: '',
      },
      partnerPhone: {
        type: String,
        trim: true,
        maxlength: 20,
        default: '',
      },
      partnerUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      partnerRelation: {
        type: String,
        trim: true,
        maxlength: 40,
        default: '',
      },
    },
    shiftHandshake: {
      startPin: { type: String, default: '' },
      endPin: { type: String, default: '' },
      startPinVerifiedAt: { type: Date, default: null },
      endPinVerifiedAt: { type: Date, default: null },
      failedPinAttempts: { type: Number, default: 0, min: 0 },
    },
    pipelineStage: {
      type: String,
      enum: ['applied', 'shortlisted', 'interview_scheduled', 'offer_sent', 'hired', 'completed', 'rejected'],
      default: 'applied',
    },
    interviewDetails: {
      scheduledAt: { type: Date, default: null },
      mode: {
        type: String,
        enum: ['online', 'in_person', 'phone'],
        default: 'online',
      },
      meetingLink: { type: String, trim: true, maxlength: 400, default: '' },
      notes: { type: String, trim: true, maxlength: 500, default: '' },
    },
    certificate: {
      certificateId: { type: String, trim: true, default: '' },
      issuedAt: { type: Date, default: null },
      roleTitle: { type: String, trim: true, maxlength: 140, default: '' },
      employerDisplayName: { type: String, trim: true, maxlength: 140, default: '' },
    },
    completedAt: {
      type: Date,
      default: null,
    },
    employerRating: {
      punctuality: { type: Number, min: 1, max: 5 },
      skill: { type: Number, min: 1, max: 5 },
      overall: { type: Number, min: 1, max: 5 },
      comment: { type: String, trim: true, maxlength: 240, default: '' },
      ratedAt: { type: Date, default: null },
    },
    workerRating: {
      timelyPayment: { type: Number, min: 1, max: 5 },
      safeSite: { type: Number, min: 1, max: 5 },
      overall: { type: Number, min: 1, max: 5 },
      comment: { type: String, trim: true, maxlength: 240, default: '' },
      ratedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  }
);

// =============================================================================
// Indexes
// =============================================================================

// Prevent a worker from applying to the same job more than once
applicationSchema.index({ worker: 1, job: 1 }, { unique: true });

// Compound index for employer dashboard: list all applications for their jobs
applicationSchema.index({ employer: 1, status: 1 });

// =============================================================================
// Export
// =============================================================================
const Application = mongoose.model('Application', applicationSchema);
module.exports = Application;

