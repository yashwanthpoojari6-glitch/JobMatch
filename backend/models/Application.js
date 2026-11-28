const mongoose = require('mongoose');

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
        values: ['pending', 'shortlisted', 'accepted', 'rejected', 'completed'],
        message: '{VALUE} is not a valid application status.',
      },
      default: 'pending',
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

