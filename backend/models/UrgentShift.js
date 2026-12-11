const mongoose = require('mongoose');
const {
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  WORK_MODES,
  COMFORT_PREFERENCES,
} = require('../utils/tradeCategories');

const urgentShiftSchema = new mongoose.Schema({
  employerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Employer ID is required.'],
    index: true,
  },
  title: {
    type: String,
    required: [true, 'Shift title is required.'],
    trim: true,
    maxlength: [140, 'Title cannot exceed 140 characters.'],
  },
  tradeCategory: {
    type: String,
    required: [true, 'Trade category is required.'],
    trim: true,
  },
  categoryGroup: {
    type: String,
    enum: CATEGORY_GROUP_IDS,
    default: 'other',
  },
  workFormat: {
    type: String,
    enum: WORK_FORMATS,
    default: 'one_time',
  },
  workMode: {
    type: String,
    enum: WORK_MODES,
    default: 'on_site',
    index: true,
  },
  careerRestartFriendly: {
    type: Boolean,
    default: false,
    index: true,
  },
  isInHomeJob: {
    type: Boolean,
    default: false,
  },
  comfortPreference: {
    type: String,
    enum: COMFORT_PREFERENCES,
    default: 'open_to_all',
  },
  pairFriendly: {
    type: Boolean,
    default: false,
  },
  timeSlot: {
    type: String,
    trim: true,
    maxlength: 100,
    default: '',
  },
  payAmount: {
    type: Number,
    required: [true, 'Pay amount is required.'],
    min: [0, 'Pay amount cannot be negative.'],
  },
  payType: {
    type: String,
    enum: ['hourly', 'daily', 'monthly', 'shift', 'fixed'],
    default: 'daily',
  },
  city: {
    type: String,
    required: [true, 'City is required.'],
    lowercase: true,
    trim: true,
  },
  pincode: {
    type: String,
    trim: true,
    default: '',
  },
  exactAddress: {
    type: String,
    trim: true,
    maxlength: [300, 'Exact address cannot exceed 300 characters.'],
    default: '',
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      default: [0, 0],
    },
  },
  radiusKm: {
    type: Number,
    default: 10,
    min: 1,
    max: 100,
  },
  status: {
    type: String,
    enum: ['open', 'accepted', 'completed', 'cancelled'],
    default: 'open',
  },
  acceptedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  safetyFlagged: {
    type: Boolean,
    default: false,
  },
  safetyCancelledBy: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  shiftHandshake: {
    startPin: { type: String, default: '' },
    endPin: { type: String, default: '' },
    startPinVerifiedAt: { type: Date, default: null },
    endPinVerifiedAt: { type: Date, default: null },
    failedPinAttempts: { type: Number, default: 0, min: 0 },
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 86400, // Auto-expire urgent shifts after 24 hours
  },
});

urgentShiftSchema.index({ location: '2dsphere' });
urgentShiftSchema.index({ status: 1, city: 1, pincode: 1, createdAt: -1 });

const UrgentShift = mongoose.model('UrgentShift', urgentShiftSchema);
module.exports = UrgentShift;
