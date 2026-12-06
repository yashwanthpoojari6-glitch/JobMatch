const User = require('../models/User');
const jwt = require('jsonwebtoken');
const {
  INDIAN_MOBILE_REGEX,
  EMAIL_REGEX,
  normalizeEmail,
  serializeUser,
} = require('../utils/profileHelpers');
const { hasEmailProvider } = require('../utils/otpProvider');
const { EMPLOYER_HOUSEHOLD_TYPES, USER_GENDERS } = require('../utils/tradeCategories');

// =============================================================================
// Helper — Generate signed JWT
// =============================================================================
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

// =============================================================================
// Simulated OTP constant (used in dev / demo mode)
// In production this would be replaced by a real OTP service (Twilio, etc.)
// =============================================================================
const SIMULATED_OTP = '1234';

// =============================================================================
// Helper — Normalize & Validate 10-Digit Indian Phone Number
// =============================================================================
const normalizePhone = (raw) => {
  if (!raw) return '';
  let digits = String(raw).replace(/\D/g, '');
  // Auto-strip leading +91 / 91 if 12 digits
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
};

// =============================================================================
// @desc    Register a new user (Worker, Employer, or Admin)
// @route   POST /api/auth/register
// @access  Public
// =============================================================================
const registerUser = async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      password,
      role,
      gender,
      verificationToken,
      location,
      workerProfile,
      employerProfile,
      studentProfile,
    } = req.body;

    // ------ Basic field validation ------------------------------------------
    if (!name || !phone || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, phone, email, password, and role.',
      });
    }

    if (String(name).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const cleanPhone = normalizePhone(phone);
    if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit Indian mobile number (starting with 6-9).',
      });
    }

    const normalizedRole = typeof role === 'string' ? role.toLowerCase() : role;

    if (!['worker', 'employer', 'student', 'admin'].includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be one of: worker, employer, student, admin.',
      });
    }

    // Email is mandatory for self-service roles (admin is seeded separately)
    const cleanEmail = normalizeEmail(email);
    if (normalizedRole !== 'admin' && !cleanEmail) {
      return res.status(400).json({ success: false, message: 'Please provide your Gmail / Email ID.' });
    }
    if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address (e.g. name@gmail.com).' });
    }
    if (cleanEmail && (await User.exists({ email: cleanEmail }))) {
      return res.status(400).json({ success: false, message: 'An account with this email is already registered.' });
    }

    // Block Admin Creation if an admin already exists
    if (normalizedRole === 'admin') {
      const adminExists = await User.exists({ role: 'admin' });
      if (adminExists) {
        return res.status(403).json({
          success: false,
          message: 'Admin registration is closed. Only one system admin is allowed.',
        });
      }
    }

    // ------ Duplicate phone & suspension check -------------------------------
    const existingUser = await User.findOne({ phone: cleanPhone });
    if (existingUser && existingUser.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by the admin.',
      });
    }
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this phone number already exists.',
      });
    }

    // ------ Email OTP verification check ------------------------------------
    const requireSignupOtp =
      normalizedRole !== 'admin' &&
      (process.env.REQUIRE_SIGNUP_OTP === 'true' ||
        (process.env.REQUIRE_SIGNUP_OTP !== 'false' && hasEmailProvider()));

    let emailVerified = false;
    if (verificationToken) {
      let decoded;
      try {
        decoded = jwt.verify(String(verificationToken), process.env.JWT_SECRET);
      } catch {
        return res.status(400).json({
          success: false,
          message: 'Email verification expired. Please request a new 6-digit code.',
        });
      }
      if (
        !decoded?.verified ||
        decoded.purpose !== 'signup' ||
        normalizeEmail(decoded.email) !== cleanEmail
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid email verification token. Please verify your email again.',
        });
      }
      emailVerified = true;
    } else if (requireSignupOtp) {
      return res.status(400).json({
        success: false,
        message: 'Please verify your email with the 6-digit code before creating an account.',
      });
    }

    // ------ Build user data object ------------------------------------------
    const userData = {
      name: name.trim(),
      phone: cleanPhone,
      password,
      role: normalizedRole,
      gender:
        normalizedRole === 'admin'
          ? 'prefer_not_to_say'
          : USER_GENDERS.includes(gender)
            ? gender
            : 'prefer_not_to_say',
      isEmailVerified: emailVerified,
      isVerified: emailVerified,
      // Safe GeoJSON placeholder so the 2dsphere index never rejects the doc.
      // Users set their real location later from "My Profile".
      location: { type: 'Point', coordinates: [0, 0] },
    };
    if (cleanEmail) userData.email = cleanEmail;

    // Attach GeoJSON location if provided
    if (
      location &&
      location.coordinates &&
      Array.isArray(location.coordinates) &&
      location.coordinates.length === 2
    ) {
      const [lng, lat] = location.coordinates.map(Number);
      if (!isNaN(lng) && !isNaN(lat)) {
        userData.location = {
          type: 'Point',
          coordinates: [lng, lat],
        };
      }
    }

    // Attach worker-specific profile
    if (normalizedRole === 'worker') {
      const rawWorkerType = workerProfile?.workerType;
      const workerType = ['local', 'skilled', 'both'].includes(rawWorkerType) ? rawWorkerType : 'local';

      let localTrades = [];
      if (workerProfile && workerProfile.localTrades) {
        const rawTrades = workerProfile.localTrades;
        localTrades = Array.isArray(rawTrades)
          ? rawTrades.map((s) => String(s).trim()).filter(Boolean)
          : typeof rawTrades === 'string'
          ? rawTrades.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
      }

      // Accept skills as array (from catalog selector) or comma-separated string
      let workerSkills = [];
      if (workerProfile && workerProfile.skills) {
        const rawSkills = workerProfile.skills;
        workerSkills = Array.isArray(rawSkills)
          ? rawSkills.map((s) => String(s).trim()).filter(Boolean)
          : typeof rawSkills === 'string'
          ? rawSkills.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
      }
      userData.workerProfile = {
        workerType,
        localTrades,
        skills: workerSkills,
        previousCompany: (workerProfile && workerProfile.previousCompany) ? workerProfile.previousCompany.trim() : '',
        companyIndustry: (workerProfile && workerProfile.companyIndustry) ? workerProfile.companyIndustry.trim() : '',
        availability: (workerProfile && workerProfile.availability) || 'available',
        experience: (workerProfile && workerProfile.experience) || '',
        bio: (workerProfile && workerProfile.bio) || '',
      };
    }

    // Attach employer-specific profile
    if (normalizedRole === 'employer') {
      const rawType = employerProfile?.type;
      const normalizedType =
        rawType && typeof rawType === 'string' && rawType.toLowerCase() === 'company'
          ? 'company'
          : 'individual';

      userData.employerProfile = {
        companyName: (employerProfile && employerProfile.companyName) || '',
        type: normalizedType,
        description: (employerProfile && employerProfile.description) || '',
      };
    }

    // Attach student-specific profile
    if (normalizedRole === 'student') {
      const rawSkills = studentProfile?.skills;
      const skillsArray = Array.isArray(rawSkills)
        ? rawSkills.map((s) => s.trim()).filter(Boolean)
        : typeof rawSkills === 'string'
        ? rawSkills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      userData.studentProfile = {
        college: (studentProfile && studentProfile.college) ? studentProfile.college.trim() : '',
        collegeState: (studentProfile && studentProfile.collegeState) ? studentProfile.collegeState.trim() : '',
        university: (studentProfile && studentProfile.university) ? studentProfile.university.trim() : '',
        degree: (studentProfile && studentProfile.degree) ? studentProfile.degree.trim() : '',
        programCategory: (studentProfile && studentProfile.programCategory) ? studentProfile.programCategory.trim() : '',
        degreeTitle: (studentProfile && studentProfile.degreeTitle) ? studentProfile.degreeTitle.trim() : '',
        specialization: (studentProfile && studentProfile.specialization) ? studentProfile.specialization.trim() : '',
        graduationYear: studentProfile?.graduationYear ? Number(studentProfile.graduationYear) : undefined,
        cgpa: (studentProfile && studentProfile.cgpa) ? studentProfile.cgpa.trim() : '',
        headline: (studentProfile && studentProfile.headline) ? studentProfile.headline.trim() : '',
        skills: skillsArray,
        availability: (studentProfile && studentProfile.availability) || 'Open to Internships',
        codingProfiles: {
          leetcodeUsername: (studentProfile?.codingProfiles?.leetcodeUsername || '').trim(),
          leetcodeEasy: Number(studentProfile?.codingProfiles?.leetcodeEasy) || 0,
          leetcodeMedium: Number(studentProfile?.codingProfiles?.leetcodeMedium) || 0,
          leetcodeHard: Number(studentProfile?.codingProfiles?.leetcodeHard) || 0,
          githubUrl: (studentProfile?.codingProfiles?.githubUrl || '').trim(),
          linkedinUrl: (studentProfile?.codingProfiles?.linkedinUrl || '').trim(),
          hackerrankUrl: (studentProfile?.codingProfiles?.hackerrankUrl || '').trim(),
          resumeUrl: (studentProfile?.codingProfiles?.resumeUrl || '').trim(),
        },
        projects: [],
        achievements: [],
        endorsements: [],
        arenaScore: 0,
      };
    }

    // ------ Create user (password hashed via pre-save hook) -----------------
    const user = await User.create(userData);

    // ------ Response --------------------------------------------------------
    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: {
        ...serializeUser(user),
        token: generateToken(user._id, user.role),
      },
    });
  } catch (error) {
    console.error('Register Error:', error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages.length > 0 ? messages.join(' ') : error.message,
      });
    }
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(400).json({
        success: false,
        message: field === 'email'
          ? 'An account with this email is already registered.'
          : 'A user with this phone number already exists.',
      });
    }
    res.status(400).json({
      success: false,
      message: error.message || 'Server error during registration.',
    });
  }
};

// =============================================================================
// @desc    Login user via:
//          1. Worker / Employer: phone + simulated OTP ('1234')
//          2. Master Admin: name + password (or phone + password)
// @route   POST /api/auth/login
// @access  Public
// =============================================================================
const loginUser = async (req, res) => {
  try {
    const { name, phone, email, identifier, password, otp } = req.body;

    // Must provide phone, email, or admin name
    if (!phone && !name && !email && !identifier) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your phone number, email, or admin name.',
      });
    }

    if (!password && !otp) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a password or OTP.',
      });
    }

    // ------ OTP-based login path --------------------------------------------
    if (otp) {
      if (otp !== SIMULATED_OTP) {
        return res.status(401).json({
          success: false,
          message: 'Invalid OTP.',
        });
      }

      if (!phone) {
        return res.status(400).json({
          success: false,
          message: 'Phone number is required for OTP login.',
        });
      }

      const cleanPhone = normalizePhone(phone);
      if (!/^\d{10}$/.test(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid 10-digit mobile number.',
        });
      }

      const user = await User.findOne({ phone: cleanPhone });

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'No account found with this phone number.',
        });
      }

      if (user.status === 'suspended') {
        return res.status(403).json({
          success: false,
          message: 'Your account has been suspended by the admin.',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Login successful (OTP).',
        data: {
          ...serializeUser(user),
          token: generateToken(user._id, user.role),
        },
      });
    }

    // ------ Password-based login path (by Phone, Email, or Admin Name) ------
    let query;
    const rawIdentifier = (identifier || email || '').toString().trim();
    if (rawIdentifier && rawIdentifier.includes('@')) {
      query = { email: normalizeEmail(rawIdentifier) };
    } else if ((phone && phone.trim()) || (rawIdentifier && /\d/.test(rawIdentifier))) {
      const cleanPhone = normalizePhone(phone || rawIdentifier);
      if (!/^\d{10}$/.test(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid 10-digit mobile number.',
        });
      }
      query = { phone: cleanPhone };
    } else if (name && name.trim()) {
      const cleanName = name.trim();
      const escaped = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query = {
        $or: [
          { name: new RegExp(`^${escaped}$`, 'i') },
          { role: 'admin', adminLoginAlias: cleanName.toLowerCase() },
        ],
      };
    }

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid phone number or email address.',
      });
    }

    // Explicitly select password (excluded by default in schema)
    const user = await User.findOne(query).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User not found.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by the admin.',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid password. Please check your credentials.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        ...serializeUser(user),
        token: generateToken(user._id, user.role),
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

// =============================================================================
// @desc    Get logged-in user's profile
// @route   GET /api/auth/me
// @access  Private (any authenticated user)
// =============================================================================
const getMe = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: serializeUser(req.user),
    });
  } catch (error) {
    console.error('GetMe Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching profile.' });
  }
};

// =============================================================================
// @desc    Update employer profile (companyName, type, description)
// @route   PUT /api/auth/employer-profile
// @access  Private (Employer only)
// =============================================================================
const updateEmployerProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'employer') {
      return res.status(403).json({ success: false, message: 'Only employers can update business profile.' });
    }

    const { companyName, type, description, employerHouseholdType } = req.body;
    if (!user.employerProfile) user.employerProfile = {};

    if (companyName !== undefined) user.employerProfile.companyName = String(companyName).trim();
    if (type && ['individual', 'company'].includes(type)) user.employerProfile.type = type;
    if (
      employerHouseholdType !== undefined &&
      EMPLOYER_HOUSEHOLD_TYPES.includes(employerHouseholdType)
    ) {
      user.employerProfile.employerHouseholdType = employerHouseholdType;
    }
    if (description !== undefined) user.employerProfile.description = String(description).trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Employer profile updated successfully.',
      data: { employerProfile: user.employerProfile },
    });
  } catch (error) {
    console.error('updateEmployerProfile Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating employer profile.' });
  }
};

// =============================================================================
// @desc    Update user Settings (theme, privacyMode, WhatsApp & Gmail perms)
// @route   PUT /api/auth/preferences
// @access  Private (any authenticated user)
// =============================================================================
const updatePreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (!user.preferences) user.preferences = {};
    const { theme, privacyMode, allowDirectWhatsApp, allowDirectEmail, emailNotifications } = req.body;

    if (theme && ['light', 'dark'].includes(theme)) {
      user.preferences.theme = theme;
    }
    if (typeof privacyMode === 'boolean') {
      user.preferences.privacyMode = privacyMode;
    }
    if (typeof allowDirectWhatsApp === 'boolean') {
      user.preferences.allowDirectWhatsApp = allowDirectWhatsApp;
    }
    if (typeof allowDirectEmail === 'boolean') {
      user.preferences.allowDirectEmail = allowDirectEmail;
    }
    if (typeof emailNotifications === 'boolean') {
      user.preferences.emailNotifications = emailNotifications;
    }

    user.markModified('preferences');
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Settings saved successfully.',
      user: serializeUser(user),
      data: { preferences: user.preferences },
    });
  } catch (error) {
    console.error('updatePreferences Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating settings.' });
  }
};

module.exports = { registerUser, loginUser, getMe, updateEmployerProfile, updatePreferences };
