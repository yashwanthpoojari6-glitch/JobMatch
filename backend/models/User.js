const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const {
  CATEGORY_GROUP_IDS,
  WORK_FORMATS,
  WORK_MODES,
  PREFERRED_SHIFT_TIMES,
  EMPLOYER_HOUSEHOLD_TYPES,
  USER_GENDERS,
} = require('../utils/tradeCategories');

// =============================================================================
// GeoJSON Point Sub-Schema
// Reusable definition for storing [longitude, latitude] coordinates.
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
// Worker Profile Sub-Schema
// Embedded document holding worker-specific fields.
// =============================================================================
const workerProfileSchema = new mongoose.Schema(
  {
    workerType: {
      type: String,
      enum: ['local', 'skilled', 'both'],
      default: 'local',
    },
    localTrades: {
      type: [String],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.every((s) => typeof s === 'string' && s.trim().length > 0);
        },
        message: 'Each trade must be a non-empty string.',
      },
    },
    skills: {
      type: [String],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.every((s) => typeof s === 'string' && s.trim().length > 0);
        },
        message: 'Each skill must be a non-empty string.',
      },
    },
    previousCompany: {
      type: String,
      trim: true,
      default: '',
    },
    companyIndustry: {
      type: String,
      trim: true,
      default: '',
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'not_available'],
      default: 'available',
    },
    availableToday: {
      type: Boolean,
      default: true,
    },
    isAvailableNow: {
      type: Boolean,
      default: false,
    },
    availabilityUpdatedAt: {
      type: Date,
      default: Date.now,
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
    dailyRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    hourlyRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    primaryTrade: {
      type: String,
      trim: true,
      default: '',
    },
    categoryGroup: {
      type: String,
      enum: CATEGORY_GROUP_IDS,
      default: 'other',
    },
    preferredWorkFormats: [
      {
        type: String,
        enum: WORK_FORMATS,
      },
    ],
    preferredWorkModes: {
      type: [
        {
          type: String,
          enum: WORK_MODES,
        },
      ],
      default: [],
    },
    isCareerRestart: {
      type: Boolean,
      default: false,
    },
    preferredShiftTime: {
      type: String,
      enum: PREFERRED_SHIFT_TIMES,
      default: 'any',
    },
    secondaryTrades: [
      {
        type: String,
        trim: true,
      },
    ],
    rateNegotiable: {
      type: Boolean,
      default: true,
    },
    completedJobsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    rateCard: {
      hourlyRate: { type: Number, min: 0, default: 0 },
      dailyRate: { type: Number, min: 0, default: 0 },
      experienceYears: { type: Number, min: 0, max: 60, default: 0 },
      primaryTrade: { type: String, trim: true, default: '' },
      secondaryTrades: [{ type: String, trim: true }],
      rateNegotiable: { type: Boolean, default: true },
    },
    voiceIntroUrl: {
      type: String,
      trim: true,
      default: '',
    },
    voiceIntroDuration: {
      type: Number,
      min: 0,
      max: 60,
      default: 0,
    },
    workSamples: [
      {
        mediaUrl: { type: String, required: true, trim: true },
        mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
        tradeTag: { type: String, trim: true, maxlength: 60, default: 'General Trade' },
        caption: { type: String, trim: true, maxlength: 160, default: '' },
        verifiedByEmployer: { type: Boolean, default: false },
        verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        verifiedAt: { type: Date, default: null },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    endorsements: {
      onTime: { type: Number, min: 0, default: 0 },
      cleanWork: { type: Number, min: 0, default: 0 },
      fairPricing: { type: Number, min: 0, default: 0 },
      repeatHires: { type: Number, min: 0, default: 0 },
    },
    reliabilityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
    },
    experience: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [500, 'Bio cannot exceed 500 characters.'],
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    experienceYears: {
      type: Number,
      min: 0,
      max: 60,
      default: 0,
    },
    expectedDailyWage: {
      type: Number,
      min: 0,
      default: 0,
    },
    workPhotos: [
      {
        url: { type: String, required: true },
        caption: { type: String, trim: true, maxlength: 80, default: '' },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    idProof: {
      docType: { type: String, trim: true, default: '' },
      docUrl: { type: String, default: '' },
      status: {
        type: String,
        enum: ['none', 'pending', 'verified', 'rejected'],
        default: 'none',
      },
      rejectionReason: { type: String, trim: true, default: '' },
      submittedAt: { type: Date, default: null },
      verifiedAt: { type: Date, default: null },
    },
    isVerifiedWorker: { type: Boolean, default: false },
    completedShiftsCount: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },
  },
  { _id: false }
);

// =============================================================================
// Employer Profile Sub-Schema
// Embedded document holding employer-specific fields.
// =============================================================================
const employerProfileSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: ['company', 'individual'],
      default: 'individual',
    },
    employerHouseholdType: {
      type: String,
      enum: EMPLOYER_HOUSEHOLD_TYPES,
      default: 'business',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters.'],
      default: '',
    },
    industry: { type: String, trim: true, default: '' },
    companySize: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    defaultContactPhone: { type: String, trim: true, default: '' },
    completedShiftsCount: { type: Number, default: 0 },
    timelyPaymentAvg: { type: Number, default: 0 },
    safeSiteAvg: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },
  },
  { _id: false }
);

// =============================================================================
// Student Profile Sub-Schema & Embedded Schemas
// =============================================================================
const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    techStack: [{ type: String, trim: true }],
    repoUrl: { type: String, trim: true, default: '' },
    liveUrl: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now },
  }
);

const achievementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    issuer: { type: String, trim: true, default: '' },
    year: { type: String, trim: true, default: '' },
    credentialUrl: { type: String, trim: true, default: '' },
    credentialFileUrl: { type: String, trim: true, default: '' },
    credentialFileName: { type: String, trim: true, default: '' },
  }
);

const studentProfileSchema = new mongoose.Schema(
  {
    college: { type: String, trim: true, default: '' },
    collegeState: { type: String, trim: true, default: '' },
    university: { type: String, trim: true, default: '' },
    degree: { type: String, trim: true, default: '' },
    programCategory: { type: String, trim: true, default: '' },
    degreeTitle: { type: String, trim: true, default: '' },
    specialization: { type: String, trim: true, default: '' },
    graduationYear: { type: Number },
    cgpa: { type: String, trim: true, default: '' },
    headline: { type: String, trim: true, maxlength: 140, default: '' },
    skills: [{ type: String, trim: true }],
    availability: {
      type: String,
      enum: [
        'Open to Internships',
        'Open to Full-Time',
        'Freelance / Projects',
        'Not Looking',
      ],
      default: 'Open to Internships',
    },
    verificationSlug: { type: String, trim: true, default: '' },
    leetcode: {
      username: { type: String, trim: true, default: '' },
      pendingUsername: { type: String, trim: true, default: '' },
      verificationCode: { type: String, trim: true, default: '' },
      ownershipVerified: { type: Boolean, default: false },
      verified: { type: Boolean, default: false },
      totalSolved: { type: Number, default: 0 },
      easySolved: { type: Number, default: 0 },
      mediumSolved: { type: Number, default: 0 },
      hardSolved: { type: Number, default: 0 },
      ranking: { type: Number, default: 0 },
      lastSyncedAt: { type: Date, default: null },
    },
    github: {
      username: { type: String, trim: true, default: '' },
      profileUrl: { type: String, trim: true, default: '' },
      pendingUsername: { type: String, trim: true, default: '' },
      verificationCode: { type: String, trim: true, default: '' },
      ownershipVerified: { type: Boolean, default: false },
      publicRepos: { type: Number, default: 0 },
      totalStars: { type: Number, default: 0 },
      followers: { type: Number, default: 0 },
      topLanguages: [{ type: String, trim: true }],
      lastSyncedAt: { type: Date, default: null },
    },
    linkedin: {
      slug: { type: String, trim: true, default: '' },
      profileUrl: { type: String, trim: true, default: '' },
      ownershipVerified: { type: Boolean, default: false },
      verifiedVia: { type: String, enum: ['', 'leetcode', 'github'], default: '' },
      lastSyncedAt: { type: Date, default: null },
    },
    linkedinUrl: { type: String, trim: true, default: '' },
    codingProfiles: {
      leetcodeUsername: { type: String, trim: true, default: '' },
      leetcodeEasy: { type: Number, default: 0, min: 0 },
      leetcodeMedium: { type: Number, default: 0, min: 0 },
      leetcodeHard: { type: Number, default: 0, min: 0 },
      leetcodeTotal: { type: Number, default: 0, min: 0 },
      leetcodeRanking: { type: Number, default: 0, min: 0 },
      leetcodeVerified: { type: Boolean, default: false },
      leetcodeLastSyncedAt: { type: Date, default: null },
      githubUrl: { type: String, trim: true, default: '' },
      linkedinUrl: { type: String, trim: true, default: '' },
      hackerrankUrl: { type: String, trim: true, default: '' },
      resumeUrl: { type: String, trim: true, default: '' },
    },
    projects: [projectSchema],
    achievements: [achievementSchema],
    arenaScore: { type: Number, default: 0 },
    weeklyArena: {
      weekKey: { type: String, default: '' },
      baselineLeetCodeSolved: { type: Number, default: 0 },
      baselineGitHubRepos: { type: Number, default: 0 },
      baselineProjectsCount: { type: Number, default: 0 },
      weeklyBonusXP: { type: Number, default: 0 },
      lastWeekXP: { type: Number, default: 0 },
      lastWeekKey: { type: String, default: '' },
      lastUpdatedAt: { type: Date, default: null },
    },
    endorsements: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: false }
);

// =============================================================================
// User Schema — Unified across Worker, Employer, Student, and Admin roles
// =============================================================================
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters.'],
      maxlength: [100, 'Name cannot exceed 100 characters.'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required.'],
      unique: true,
      trim: true,
      validate: {
        validator: function (v) {
          return /^\d{10}$/.test(v);
        },
        message: (props) => `${props.value} is not a valid 10-digit mobile number.`,
      },
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
      validate: {
        validator: function (v) {
          return v === undefined || v === null || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
        },
        message: (props) => `${props.value} is not a valid email address.`,
      },
    },
    locationLabel: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    pincode: {
      type: String,
      trim: true,
      default: '',
    },
    isAvailableNow: {
      type: Boolean,
      default: false,
    },
    lastAvailableAt: {
      type: Date,
      default: null,
    },
    tradeCategory: {
      type: String,
      trim: true,
      default: 'General',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [500, 'Bio cannot exceed 500 characters.'],
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    dmPrivacy: {
      type: String,
      enum: ['public', 'followers_only'],
      default: 'public',
    },
    isPrivate: {
      type: Boolean,
      default: false,
    },
    isPrivateAccount: {
      type: Boolean,
      default: false,
    },
    followRequests: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    followRequestsReceived: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    followRequestsSent: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    adminLoginAlias: {
      type: String,
      trim: true,
      lowercase: true,
      select: false,
      default: '',
    },
    preferences: {
      theme: {
        type: String,
        enum: ['light', 'dark'],
        default: 'light',
      },
      privacyMode: {
        type: Boolean,
        default: false,
      },
      allowDirectWhatsApp: {
        type: Boolean,
        default: true,
      },
      allowDirectEmail: {
        type: Boolean,
        default: true,
      },
      emailNotifications: {
        type: Boolean,
        default: true,
      },
    },
    password: {
      type: String,
      required: [true, 'Password is required.'],
      minlength: [6, 'Password must be at least 6 characters.'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['worker', 'employer', 'student', 'admin'],
        message: '{VALUE} is not a valid role.',
      },
      required: [true, 'Role is required.'],
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'suspended'],
        message: '{VALUE} is not a valid status.',
      },
      default: 'active',
    },
    location: {
      type: geoPointSchema,
      default: undefined,
    },
    voiceIntroUrl: {
      type: String,
      trim: true,
      default: '',
    },
    voiceIntroDuration: {
      type: Number,
      min: 0,
      max: 60,
      default: 0,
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
    resumeUpdatedAt: {
      type: Date,
      default: null,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    dailyRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    hourlyRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    experienceYears: {
      type: Number,
      min: 0,
      max: 60,
      default: 0,
    },
    primaryTrade: {
      type: String,
      trim: true,
      default: '',
    },
    categoryGroup: {
      type: String,
      enum: CATEGORY_GROUP_IDS,
      default: 'other',
    },
    preferredWorkFormats: [
      {
        type: String,
        enum: WORK_FORMATS,
      },
    ],
    preferredWorkModes: {
      type: [
        {
          type: String,
          enum: WORK_MODES,
        },
      ],
      default: [],
    },
    isCareerRestart: {
      type: Boolean,
      default: false,
    },
    hasEShramCard: {
      type: Boolean,
      default: false,
    },
    preferredShiftTime: {
      type: String,
      enum: PREFERRED_SHIFT_TIMES,
      default: 'any',
    },
    secondaryTrades: [
      {
        type: String,
        trim: true,
      },
    ],
    rateNegotiable: {
      type: Boolean,
      default: true,
    },
    completedJobsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    isPhoneVerified: {
      type: Boolean,
      default: true,
    },
    gender: {
      type: String,
      enum: USER_GENDERS,
      default: 'prefer_not_to_say',
      index: true,
    },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 80, default: '' },
      phone: { type: String, trim: true, maxlength: 20, default: '' },
      relation: { type: String, trim: true, maxlength: 40, default: '' },
    },
    workerProfile: {
      type: workerProfileSchema,
      default: undefined,
    },
    employerProfile: {
      type: employerProfileSchema,
      default: undefined,
    },
    studentProfile: {
      type: studentProfileSchema,
      default: undefined,
    },
    savedJobs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'JobPost',
      },
    ],
    employerSafetyStats: {
      avgRating: { type: Number, default: 0, min: 0, max: 5 },
      reviewCount: { type: Number, default: 0, min: 0 },
      safeEnvironmentPct: { type: Number, default: 0, min: 0, max: 100 },
      respectfulPct: { type: Number, default: 0, min: 0, max: 100 },
      onTimePaymentPct: { type: Number, default: 0, min: 0, max: 100 },
    },
    unpaidDisputeStrikes: {
      type: Number,
      default: 0,
      min: 0,
    },
    performanceStats: {
      avgRating: { type: Number, default: 0, min: 0, max: 5 },
      reviewCount: { type: Number, default: 0, min: 0 },
    },
    loyaltyPoints: {
      type: Number,
      default: 0,
      min: 0,
    },
    pointsHistory: [
      {
        eventKey: { type: String, trim: true, default: '' },
        reason: { type: String, trim: true, maxlength: 140, default: '' },
        points: { type: Number, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    awardedLoyaltyKeys: {
      type: [String],
      default: [],
      select: false,
    },
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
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
userSchema.index({ location: '2dsphere' });

// Compound index for quickly filtering users by role + status
userSchema.index({ role: 1, status: 1 });

// Index for Student Arena Leaderboard queries
userSchema.index({ role: 1, 'studentProfile.arenaScore': -1 });

// Indexes for Ready-Today / Worker Ecosystem and Admin ID verification queue
userSchema.index({ role: 1, 'workerProfile.availableToday': 1, status: 1 });
userSchema.index({ role: 1, isAvailableNow: -1, 'workerProfile.reliabilityScore': -1 });
userSchema.index({ role: 1, city: 1, pincode: 1 });
userSchema.index({ 'workerProfile.idProof.status': 1 });

// =============================================================================
// Pre-save Middleware
// =============================================================================
userSchema.pre('save', async function () {
  // Strictly anonymize Master Admin public display identity
  if (this.role === 'admin') {
    this.name = 'Admin';
    this.avatarUrl = '';
    this.isPhoneVerified = false;
  } else {
    this.isPhoneVerified = /^\d{10}$/.test(String(this.phone || ''));
  }

  // Keep isPrivate <-> isPrivateAccount synced
  if (this.isModified('isPrivate') && !this.isModified('isPrivateAccount')) {
    this.isPrivateAccount = Boolean(this.isPrivate);
  } else if (this.isModified('isPrivateAccount') && !this.isModified('isPrivate')) {
    this.isPrivate = Boolean(this.isPrivateAccount);
  }

  // Arena Score calculation for Student role
  if (this.role === 'student' && this.studentProfile) {
    const lc = this.studentProfile.leetcode || {};
    const cp = this.studentProfile.codingProfiles || {};
    const easy = Number(lc.easySolved !== undefined ? lc.easySolved : cp.leetcodeEasy) || 0;
    const medium = Number(lc.mediumSolved !== undefined ? lc.mediumSolved : cp.leetcodeMedium) || 0;
    const hard = Number(lc.hardSolved !== undefined ? lc.hardSolved : cp.leetcodeHard) || 0;
    const projectsCount = (this.studentProfile.projects && this.studentProfile.projects.length) || 0;
    const achievementsCount = (this.studentProfile.achievements && this.studentProfile.achievements.length) || 0;
    const endorsementsCount = (this.studentProfile.endorsements && this.studentProfile.endorsements.length) || 0;
    const gh = this.studentProfile.github || {};
    const hasGithub = gh.ownershipVerified === true ? 15 : (cp.githubUrl && cp.githubUrl.trim().length > 0 ? 15 : 0);
    const hasLinkedin = cp.linkedinUrl && cp.linkedinUrl.trim().length > 0 ? 10 : 0;

    this.studentProfile.arenaScore =
      easy * 2 +
      medium * 5 +
      hard * 10 +
      projectsCount * 50 +
      achievementsCount * 30 +
      endorsementsCount * 15 +
      hasGithub +
      hasLinkedin;
  }

  // Password hashing
  if (!this.isModified('password')) return;

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// =============================================================================
// Instance Methods
// =============================================================================
userSchema.methods.matchPassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.calculateArenaScore = function () {
  if (this.role !== 'student' || !this.studentProfile) return 0;
  const lc = this.studentProfile.leetcode || {};
  const cp = this.studentProfile.codingProfiles || {};
  const easy = Number(lc.easySolved !== undefined ? lc.easySolved : cp.leetcodeEasy) || 0;
  const medium = Number(lc.mediumSolved !== undefined ? lc.mediumSolved : cp.leetcodeMedium) || 0;
  const hard = Number(lc.hardSolved !== undefined ? lc.hardSolved : cp.leetcodeHard) || 0;
  const projectsCount = (this.studentProfile.projects && this.studentProfile.projects.length) || 0;
  const achievementsCount = (this.studentProfile.achievements && this.studentProfile.achievements.length) || 0;
  const endorsementsCount = (this.studentProfile.endorsements && this.studentProfile.endorsements.length) || 0;
  const gh2 = this.studentProfile.github || {};
  const hasGithub = gh2.ownershipVerified === true ? 15 : (cp.githubUrl && cp.githubUrl.trim().length > 0 ? 15 : 0);
  const hasLinkedin = cp.linkedinUrl && cp.linkedinUrl.trim().length > 0 ? 10 : 0;

  const score =
    easy * 2 +
    medium * 5 +
    hard * 10 +
    projectsCount * 50 +
    achievementsCount * 30 +
    endorsementsCount * 15 +
    hasGithub +
    hasLinkedin;

  this.studentProfile.arenaScore = score;
  return score;
};

// =============================================================================
// Export
// =============================================================================
const User = mongoose.model('User', userSchema);
module.exports = User;
