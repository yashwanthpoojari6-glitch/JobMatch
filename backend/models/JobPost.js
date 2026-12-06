const mongoose = require('mongoose');
const {
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  WORK_MODES,
  PAY_UNITS,
  COMFORT_PREFERENCES,
} = require('../utils/tradeCategories');

// =============================================================================
// GeoJSON Point Sub-Schema
// =============================================================================
const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true,
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: function (coords) {
          if (!Array.isArray(coords) || coords.length !== 2) return false;
          const [lng, lat] = coords;
          return lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
        },
        message:
          'Coordinates must be [longitude, latitude] with lng ∈ [-180,180] and lat ∈ [-90,90].',
      },
    },
  },
  { _id: false }
);

// =============================================================================
// JobPost Schema
// =============================================================================
const jobPostSchema = new mongoose.Schema(
  {
    employer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employer reference is required.'],
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters.'],
      default: '',
    },
    requiredSkill: {
      type: String,
      required: [true, 'Required skill is required.'],
      trim: true,
      maxlength: [100, 'Skill name cannot exceed 100 characters.'],
    },
    dailyWage: {
      type: Number,
      required: [true, 'Daily wage is required.'],
      min: [0, 'Daily wage cannot be negative.'],
      validate: {
        validator: function (v) {
          return Number.isFinite(v);
        },
        message: 'Daily wage must be a finite number.',
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters.'],
      default: '',
    },
    location: {
      type: geoPointSchema,
      required: [true, 'Job location is required.'],
    },
    city: {
      type: String,
      trim: true,
      default: '',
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
    status: {
      type: String,
      enum: {
        values: ['open', 'filled', 'cancelled', 'closed'],
        message: '{VALUE} is not a valid job status.',
      },
      default: 'open',
    },
    jobType: {
      type: String,
      enum: {
        values: ['local', 'skilled'],
        message: '{VALUE} is not a valid job type.',
      },
      default: 'local',
    },
    categoryGroup: {
      type: String,
      enum: {
        values: CATEGORY_GROUP_IDS,
        message: '{VALUE} is not a valid category group.',
      },
      default: 'other',
      index: true,
    },
    workFormat: {
      type: String,
      enum: {
        values: WORK_FORMATS,
        message: '{VALUE} is not a valid work format.',
      },
      default: 'one_time',
      index: true,
    },
    workMode: {
      type: String,
      enum: {
        values: WORK_MODES,
        message: '{VALUE} is not a valid work mode.',
      },
      default: 'on_site',
      index: true,
    },
    careerRestartFriendly: {
      type: Boolean,
      default: false,
      index: true,
    },
    timeSlot: {
      type: String,
      trim: true,
      maxlength: [100, 'Time slot cannot exceed 100 characters.'],
      default: '',
    },
    payUnit: {
      type: String,
      enum: {
        values: PAY_UNITS,
        message: '{VALUE} is not a valid pay unit.',
      },
      default: 'per_day',
    },
    isInHomeJob: {
      type: Boolean,
      default: false,
    },
    comfortPreference: {
      type: String,
      enum: {
        values: COMFORT_PREFERENCES,
        message: '{VALUE} is not a valid comfort preference.',
      },
      default: 'open_to_all',
      index: true,
    },
    pairFriendly: {
      type: Boolean,
      default: false,
      index: true,
    },
    flagged: {
      type: Boolean,
      default: false,
    },
    flagReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Flag reason cannot exceed 500 characters.'],
      default: '',
    },
    // Multi-Worker Headcount fields
    workersNeeded: {
      type: Number,
      default: 1,
      min: [1, 'At least 1 worker is required.'],
      max: [50, 'Maximum 50 workers per post.'],
    },
    hiredCount: {
      type: Number,
      default: 0,
      min: [0, 'Hired count cannot be negative.'],
    },
    // ── Instant Daily-Wage Hiring fields ───────────────────────────────────────
    isUrgent: {
      type: Boolean,
      default: false,
    },
    allowDirectCall: {
      type: Boolean,
      default: false,
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: function (v) {
          if (!v || v === '') return true;
          return /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10));
        },
        message: 'contactPhone must be a valid 10-digit Indian mobile number.',
      },
    },
    // ── Structured Wage, Shift Timing & Perks Clarity fields ──────────────────
    payoutFrequency: {
      type: String,
      enum: {
        values: ['same_day_upi_cash', 'weekly', 'monthly'],
        message: '{VALUE} is not a valid payout frequency.',
      },
      default: 'same_day_upi_cash',
    },
    shiftTiming: {
      type: String,
      enum: {
        values: ['morning', 'afternoon', 'night', 'full_day', 'flexible'],
        message: '{VALUE} is not a valid shift timing.',
      },
      default: 'full_day',
    },
    perks: [
      {
        type: String,
        enum: {
          values: [
            'meals_provided',
            'travel_allowance',
            'tools_provided',
            'accommodation',
            'overtime_pay',
          ],
          message: '{VALUE} is not a valid perk.',
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// =============================================================================
// Indexes
// =============================================================================

// 2dsphere index on location for geospatial queries ($geoNear, $near, etc.)
jobPostSchema.index({ location: '2dsphere' });

// Compound index for listing jobs by status and recency
jobPostSchema.index({ status: 1, createdAt: -1 });

// Index for admin flagged-post queries
jobPostSchema.index({ flagged: 1 });

// Index for employer dashboard listing queries
jobPostSchema.index({ employer: 1, createdAt: -1 });

// =============================================================================
// Export
// =============================================================================
const JobPost = mongoose.model('JobPost', jobPostSchema);
module.exports = JobPost;
