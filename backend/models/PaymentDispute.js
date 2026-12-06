const mongoose = require('mongoose');

const paymentProofSchema = new mongoose.Schema(
  {
    paymentMethod: {
      type: String,
      enum: ['upi', 'bank_transfer', 'cash', 'other'],
      default: 'upi',
    },
    transactionId: {
      type: String,
      trim: true,
      maxlength: [100, 'Transaction ID cannot exceed 100 characters.'],
      default: '',
    },
    paidAmount: {
      type: Number,
      min: [0, 'Paid amount cannot be negative.'],
      default: 0,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    proofImageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    note: {
      type: String,
      trim: true,
      maxlength: [400, 'Proof note cannot exceed 400 characters.'],
      default: '',
    },
    submittedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const adminResolutionSchema = new mongoose.Schema(
  {
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    decisionNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Decision note cannot exceed 500 characters.'],
      default: '',
    },
    employerFlagged: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const paymentDisputeSchema = new mongoose.Schema(
  {
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
    jobTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: [120, 'Job title cannot exceed 120 characters.'],
    },
    expectedAmount: {
      type: Number,
      required: true,
      min: [1, 'Expected amount must be at least 1.'],
    },
    workerNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters.'],
      default: '',
    },
    status: {
      type: String,
      enum: ['open', 'proof_submitted', 'resolved_paid', 'resolved_unpaid', 'dismissed'],
      default: 'open',
      index: true,
    },
    employerProof: {
      type: paymentProofSchema,
      default: undefined,
    },
    adminResolution: {
      type: adminResolutionSchema,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

paymentDisputeSchema.index(
  { workerId: 1, applicationId: 1 },
  {
    unique: true,
    partialFilterExpression: { applicationId: { $type: 'objectId' } },
  }
);

paymentDisputeSchema.index(
  { workerId: 1, shiftId: 1 },
  {
    unique: true,
    partialFilterExpression: { shiftId: { $type: 'objectId' } },
  }
);

module.exports = mongoose.model('PaymentDispute', paymentDisputeSchema);
