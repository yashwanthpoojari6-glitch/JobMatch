const mongoose = require('mongoose');

const shiftSafetySessionSchema = new mongoose.Schema(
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
      index: true,
    },
    shiftId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UrgentShift',
      default: null,
      index: true,
    },
    jobTitle: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    locationSnapshot: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    status: {
      type: String,
      enum: ['checked_in', 'checked_out_safe', 'sos_active', 'sos_resolved'],
      default: 'checked_in',
      index: true,
    },
    checkedInAt: {
      type: Date,
      default: Date.now,
    },
    checkedOutAt: {
      type: Date,
      default: null,
    },
    sosTriggeredAt: {
      type: Date,
      default: null,
    },
    sosCoords: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    sosNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

shiftSafetySessionSchema.index({ workerId: 1, createdAt: -1 });
shiftSafetySessionSchema.index({ status: 1, sosTriggeredAt: -1 });

module.exports = mongoose.model('ShiftSafetySession', shiftSafetySessionSchema);
