const mongoose = require('mongoose');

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
  payAmount: {
    type: Number,
    required: [true, 'Pay amount is required.'],
    min: [0, 'Pay amount cannot be negative.'],
  },
  payType: {
    type: String,
    enum: ['hourly', 'daily', 'fixed'],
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
