const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const User = require('../models/User');
const WeeklyWinner = require('../models/WeeklyWinner');
const { applyBasicFields, serializeUser } = require('../utils/profileHelpers');
const { isProfileCompleteForLoyalty, awardLoyaltyPoints } = require('../utils/loyaltyHelpers');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');
const {
  stripProtectedPerformanceFields,
  computePerformanceScorecard,
} = require('../utils/scorecardEngine');
const {
  getCurrentIstWeekKey,
  getPreviousIstWeekKey,
  computeWeeklyStats,
} = require('../utils/weeklyArenaHelper');

// =============================================================================
// Helper — Ensure Clean Verification Slug per Student (e.g. yashwanth-4821)
// =============================================================================
async function ensureStudentVerificationSlug(user) {
  if (!user.studentProfile) user.studentProfile = {};
  if (user.studentProfile.verificationSlug && user.studentProfile.verificationSlug.trim()) {
    return user.studentProfile.verificationSlug.trim();
  }
  const rawFirst = (user.name || '').split(/\s+/)[0] || 'student';
  const cleanFirst = rawFirst.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const slug = `${cleanFirst}-${randomDigits}`;

  user.studentProfile.verificationSlug = slug;
  user.markModified('studentProfile');
  await user.save();
  return slug;
}

// =============================================================================
// Helper — Clean & Normalize LeetCode Username / URL
// =============================================================================
function extractCleanLeetCodeHandle(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return '';
  let clean = rawInput.trim();
  clean = clean
    .replace(/^https?:\/\/leetcode\.com\/u\//i, '')
    .replace(/^https?:\/\/leetcode\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[?#].*$/, '') // strip query strings / hash
    .replace(/\/+$/, '')
    .trim();
  return clean;
}

// =============================================================================
// Helper — Fetch Verified LeetCode Profile & Stats
// Queries LeetCode GraphQL for websites array, githubUrl, ranking, and solved counts
// =============================================================================
async function fetchVerifiedLeetCodeStats(rawInput) {
  const cleanUsername = extractCleanLeetCodeHandle(rawInput);

  if (!cleanUsername) {
    throw Object.assign(new Error('Please provide a LeetCode username or profile URL.'), { statusCode: 400 });
  }

  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(cleanUsername)) {
    throw Object.assign(
      new Error('Invalid LeetCode username. Only letters, digits, hyphens, and underscores (1–40 chars) are allowed.'),
      { statusCode: 400 }
    );
  }

  // --- Primary: LeetCode Official GraphQL API ---
  const graphqlBody = JSON.stringify({
    query: `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          username
          githubUrl
          linkedinUrl
          profile {
            ranking
            websites
          }
          submitStatsGlobal {
            acSubmissionNum {
              difficulty
              count
            }
          }
        }
      }
    `,
    variables: { username: cleanUsername },
  });

  try {
    const rawText = await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: 'leetcode.com',
          path: '/graphql',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(graphqlBody),
            'Referer': 'https://leetcode.com',
            'Origin': 'https://leetcode.com',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
          timeout: 6000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve(data));
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('LeetCode GraphQL request timed out'));
      });
      req.write(graphqlBody);
      req.end();
    });

    const json = JSON.parse(rawText);

    if (json.errors || !json.data) {
      throw new Error('LeetCode GraphQL returned errors');
    }

    const matchedUser = json.data.matchedUser;
    if (!matchedUser) {
      throw Object.assign(
        new Error(
          'LeetCode profile not found. Check your handle and ensure your profile is public.'
        ),
        { statusCode: 404 }
      );
    }

    const submissionNums = matchedUser.submitStatsGlobal?.acSubmissionNum || [];
    const findCount = (difficulty) => {
      const entry = submissionNums.find((s) => s.difficulty === difficulty);
      return entry ? entry.count : 0;
    };

    return {
      username: matchedUser.username || cleanUsername,
      websites: Array.isArray(matchedUser.profile?.websites) ? matchedUser.profile.websites : [],
      githubUrl: matchedUser.githubUrl || '',
      ranking: matchedUser.profile?.ranking || 0,
      totalSolved: findCount('All'),
      easySolved: findCount('Easy'),
      mediumSolved: findCount('Medium'),
      hardSolved: findCount('Hard'),
    };
  } catch (err) {
    // If user was explicitly not found (404) or bad input (400), re-throw immediately
    if (err.statusCode === 404 || err.statusCode === 400) throw err;

    // Network or rate-limit errors: try open-source fallback
    console.warn('LeetCode GraphQL failed, trying fallback API:', err.message);

    try {
      // 1. Fetch profile endpoint
      const profileText = await new Promise((resolve, reject) => {
        const req = https.get(
          {
            hostname: 'alfa-leetcode-api.onrender.com',
            path: `/${cleanUsername}`,
            headers: { 'User-Agent': 'jobmatch-portal/1.0' },
            timeout: 8000,
          },
          (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => resolve(data));
          }
        );
        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error('Fallback LeetCode profile API timed out'));
        });
      });
      const profileJson = JSON.parse(profileText);

      // 2. Fetch solved stats
      const solvedText = await new Promise((resolve, reject) => {
        const req = https.get(
          {
            hostname: 'alfa-leetcode-api.onrender.com',
            path: `/${cleanUsername}/solved`,
            headers: { 'User-Agent': 'jobmatch-portal/1.0' },
            timeout: 8000,
          },
          (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => resolve(data));
          }
        );
        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error('Fallback LeetCode solved API timed out'));
        });
      });
      const solvedJson = JSON.parse(solvedText);

      return {
        username: cleanUsername,
        websites: Array.isArray(profileJson.websites)
          ? profileJson.websites
          : (profileJson.website ? [profileJson.website] : []),
        githubUrl: profileJson.github || profileJson.githubUrl || '',
        totalSolved: solvedJson.solvedProblem || 0,
        easySolved: solvedJson.easySolved || 0,
        mediumSolved: solvedJson.mediumSolved || 0,
        hardSolved: solvedJson.hardSolved || 0,
        ranking: profileJson.ranking || 0,
      };
    } catch {
      throw Object.assign(
        new Error(
          'Could not verify LeetCode profile. The service may be temporarily unavailable. Try again in a few seconds.'
        ),
        { statusCode: 503 }
      );
    }
  }
}

// =============================================================================
// XP Recalculator
// =============================================================================
function recalcArenaScore(sp) {
  const lc = sp.leetcode || {};
  const cp = sp.codingProfiles || {};
  let score = 0;

  const easy = Number(lc.easySolved !== undefined ? lc.easySolved : cp.leetcodeEasy) || 0;
  const medium = Number(lc.mediumSolved !== undefined ? lc.mediumSolved : cp.leetcodeMedium) || 0;
  const hard = Number(lc.hardSolved !== undefined ? lc.hardSolved : cp.leetcodeHard) || 0;

  score += easy * 2;
  score += medium * 5;
  score += hard * 10;

  if (cp.githubUrl || (sp.github && sp.github.ownershipVerified)) score += 15;
  if (sp.linkedin && sp.linkedin.ownershipVerified) score += 10;
  if (cp.resumeUrl) score += 10;
  if (cp.hackerrankUrl) score += 5;

  score += (sp.projects || []).length * 50;
  score += (sp.achievements || []).length * 30;
  score += (sp.endorsements || []).length * 15;

  return score;
}

// =============================================================================
// @desc    Step 1: Initiate LeetCode Account Ownership Verification Challenge
// @route   POST /api/students/leetcode/init-verification
// @access  Private — Student only
// =============================================================================
const initLeetCodeVerification = async (req, res) => {
  try {
    const { username } = req.body;
    const cleanUsername = extractCleanLeetCodeHandle(username);

    if (!cleanUsername || !/^[a-zA-Z0-9_-]{1,40}$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid LeetCode username. Only letters, digits, hyphens, and underscores (1–40 chars) are allowed.',
      });
    }

    // Duplicate Handle Guard: Prevent claiming an already verified handle
    const duplicate = await User.findOne({
      _id: { $ne: req.user._id },
      role: 'student',
      $or: [
        {
          'studentProfile.leetcode.username': new RegExp(`^${cleanUsername}$`, 'i'),
          'studentProfile.leetcode.ownershipVerified': true,
        },
        {
          'studentProfile.codingProfiles.leetcodeUsername': new RegExp(`^${cleanUsername}$`, 'i'),
          'studentProfile.codingProfiles.leetcodeVerified': true,
        },
      ],
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'This LeetCode handle is already verified by another student account.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    const verificationSlug = await ensureStudentVerificationSlug(user);
    if (!user.studentProfile.leetcode) user.studentProfile.leetcode = {};

    user.studentProfile.leetcode.pendingUsername = cleanUsername;
    user.markModified('studentProfile');
    await user.save();

    const clientOrigin = process.env.CLIENT_URL || req.headers.origin || 'http://localhost:5173';
    const verificationUrl = `${clientOrigin}/verify/${verificationSlug}`;

    return res.status(200).json({
      success: true,
      username: cleanUsername,
      verificationSlug,
      verificationUrl,
      message: 'Portfolio verification link ready! Add it to LeetCode Profile -> Websites -> Add Website, or link your verified GitHub on LeetCode.',
    });
  } catch (error) {
    console.error('initLeetCodeVerification Error:', error);
    return res.status(500).json({ success: false, message: 'Server error generating verification link.' });
  }
};

// =============================================================================
// @desc    Step 2: Verify LeetCode Account Ownership & Sync Real Stats
// @route   POST /api/students/leetcode/sync
// @access  Private — Student only
// =============================================================================
const syncLeetCodeStats = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    const currentLc = user.studentProfile?.leetcode || {};
    const rawTarget =
      req.body.username ||
      currentLc.pendingUsername ||
      currentLc.username ||
      user.studentProfile?.codingProfiles?.leetcodeUsername ||
      '';
    const targetUsername = extractCleanLeetCodeHandle(rawTarget);

    if (!targetUsername) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your LeetCode username or profile URL.',
      });
    }

    // Duplicate Handle Guard (if not already verified for this same handle)
    const isAlreadyVerifiedSameHandle = Boolean(
      currentLc.ownershipVerified &&
      currentLc.username &&
      currentLc.username.toLowerCase() === targetUsername.toLowerCase()
    );

    if (!isAlreadyVerifiedSameHandle) {
      const duplicate = await User.findOne({
        _id: { $ne: req.user._id },
        role: 'student',
        $or: [
          {
            'studentProfile.leetcode.username': new RegExp(`^${targetUsername}$`, 'i'),
            'studentProfile.leetcode.ownershipVerified': true,
          },
          {
            'studentProfile.codingProfiles.leetcodeUsername': new RegExp(`^${targetUsername}$`, 'i'),
            'studentProfile.codingProfiles.leetcodeVerified': true,
          },
        ],
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'This LeetCode handle is already verified by another student account.',
        });
      }
    }

    // Ensure student verification slug exists
    const verificationSlug = await ensureStudentVerificationSlug(user);
    const clientOrigin = process.env.CLIENT_URL || req.headers.origin || 'http://localhost:5173';
    const verificationUrl = `${clientOrigin}/verify/${verificationSlug}`;

    // Fetch live profile + solved counts from LeetCode
    const stats = await fetchVerifiedLeetCodeStats(targetUsername);

    // Ownership Verification Rules:
    // 1. isAlreadyVerifiedSameHandle: account was ALREADY ownership-verified for this exact handle.
    // 2. matchedWebsite: Any URL in matchedUser.profile.websites contains verificationSlug.
    // 3. matchedGithubCrossLink: Student already verified GitHub on portal AND matchedUser.githubUrl matches that verified GitHub username.
    const websites = stats.websites || [];
    const slugLower = verificationSlug.toLowerCase();
    const matchedWebsite = websites.some((url) => {
      if (!url || typeof url !== 'string') return false;
      return url.toLowerCase().includes(slugLower);
    });

    const verifiedGhUsername = (user.studentProfile?.github?.ownershipVerified && user.studentProfile?.github?.username)
      ? user.studentProfile.github.username.toLowerCase()
      : '';
    const lcGithubUrl = (stats.githubUrl || '').toLowerCase();
    const matchedGithubCrossLink = Boolean(
      verifiedGhUsername &&
      (lcGithubUrl.endsWith(`/${verifiedGhUsername}`) || lcGithubUrl.includes(`github.com/${verifiedGhUsername}`))
    );

    if (!isAlreadyVerifiedSameHandle && !matchedWebsite && !matchedGithubCrossLink) {
      return res.status(400).json({
        success: false,
        linkMissing: true,
        verificationSlug,
        verificationUrl,
        message: 'Website link not detected on your LeetCode profile yet. Open LeetCode Profile Settings -> Websites -> Add Website, paste your verification link, save, and click Verify again.',
      });
    }

    if (!user.studentProfile) user.studentProfile = {};
    if (!user.studentProfile.codingProfiles) user.studentProfile.codingProfiles = {};
    if (!user.studentProfile.leetcode) user.studentProfile.leetcode = {};

    const syncedAt = new Date();
    const prevTotal = currentLc.totalSolved || 0;

    // Lock in verified ownership
    user.studentProfile.leetcode.username = stats.username || targetUsername;
    user.studentProfile.leetcode.pendingUsername = '';
    user.studentProfile.leetcode.ownershipVerified = true;
    user.studentProfile.leetcode.verified = true;
    user.studentProfile.leetcode.totalSolved = stats.totalSolved;
    user.studentProfile.leetcode.easySolved = stats.easySolved;
    user.studentProfile.leetcode.mediumSolved = stats.mediumSolved;
    user.studentProfile.leetcode.hardSolved = stats.hardSolved;
    user.studentProfile.leetcode.ranking = stats.ranking;
    user.studentProfile.leetcode.lastSyncedAt = syncedAt;

    // Keep codingProfiles in sync for backward compatibility
    const cp = user.studentProfile.codingProfiles;
    cp.leetcodeUsername = stats.username || targetUsername;
    cp.leetcodeEasy = stats.easySolved;
    cp.leetcodeMedium = stats.mediumSolved;
    cp.leetcodeHard = stats.hardSolved;
    cp.leetcodeTotal = stats.totalSolved;
    cp.leetcodeRanking = stats.ranking;
    cp.leetcodeVerified = true;
    cp.leetcodeLastSyncedAt = syncedAt;

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    // First-Time Link & Weekly Baseline Guard: pre-existing solved counts
    // never inflate current week's Weekly XP.
    const currentWeekKey = getCurrentIstWeekKey(syncedAt);
    if (!user.studentProfile.weeklyArena || user.studentProfile.weeklyArena.weekKey !== currentWeekKey) {
      const rolled = computeWeeklyStats(user, syncedAt);
      if (rolled.nextWeeklyArena) {
        user.studentProfile.weeklyArena = rolled.nextWeeklyArena;
      }
    }
    if (!isAlreadyVerifiedSameHandle) {
      user.studentProfile.weeklyArena.weekKey = currentWeekKey;
      user.studentProfile.weeklyArena.baselineLeetCodeSolved = stats.totalSolved;
      user.studentProfile.weeklyArena.lastUpdatedAt = syncedAt;
    }

    user.markModified('studentProfile');
    await user.save();

    const diff = stats.totalSolved - prevTotal;
    const message = isAlreadyVerifiedSameHandle
      ? (diff > 0
          ? `✓ LeetCode stats updated! (+${diff} new solved — ${stats.totalSolved} total)`
          : `✓ Your LeetCode stats are up to date! (${stats.totalSolved} solved)`)
      : (matchedGithubCrossLink
          ? `✓ LeetCode account @${stats.username} auto-verified via your verified GitHub cross-link! (${stats.totalSolved} solved)`
          : `✓ LeetCode account @${stats.username} verified and synced! (${stats.totalSolved} solved)`);

    return res.status(200).json({
      success: true,
      message,
      user,
      studentProfile: user.studentProfile,
      data: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        status: user.status,
        studentProfile: user.studentProfile,
      },
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode < 500
        ? error.message
        : 'Server error syncing LeetCode stats. Try again in a moment.';
    console.error('syncLeetCodeStats Error:', error.message);
    return res.status(statusCode).json({ success: false, message });
  }
};

// =============================================================================
// @desc    Unlink LeetCode account from student profile
// @route   DELETE /api/students/leetcode/unlink
// @access  Private — Student only
// =============================================================================
const unlinkLeetCode = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (!user.studentProfile) user.studentProfile = {};
    user.studentProfile.leetcode = {
      username: '',
      pendingUsername: '',
      verificationCode: '',
      ownershipVerified: false,
      verified: false,
      totalSolved: 0,
      easySolved: 0,
      mediumSolved: 0,
      hardSolved: 0,
      ranking: 0,
      lastSyncedAt: null,
    };

    if (user.studentProfile.codingProfiles) {
      user.studentProfile.codingProfiles.leetcodeUsername = '';
      user.studentProfile.codingProfiles.leetcodeEasy = 0;
      user.studentProfile.codingProfiles.leetcodeMedium = 0;
      user.studentProfile.codingProfiles.leetcodeHard = 0;
      user.studentProfile.codingProfiles.leetcodeTotal = 0;
      user.studentProfile.codingProfiles.leetcodeRanking = 0;
      user.studentProfile.codingProfiles.leetcodeVerified = false;
      user.studentProfile.codingProfiles.leetcodeLastSyncedAt = null;
    }

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'LeetCode account unlinked successfully.',
      user,
      data: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        status: user.status,
        studentProfile: user.studentProfile,
      },
    });
  } catch (error) {
    console.error('unlinkLeetCode Error:', error);
    return res.status(500).json({ success: false, message: 'Server error unlinking LeetCode.' });
  }
};

// =============================================================================
// @desc    Update student profile details & coding profiles
// @route   PUT /api/students/profile
// @access  Private — Student only
// =============================================================================
const updateStudentProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (!user.studentProfile) {
      user.studentProfile = {};
    }

    // ANTI-CHEAT: Silently strip any protected scorecard / verification fields
    stripProtectedPerformanceFields(req.body);

    // Shared basic info: name, phone, email, location, locationLabel
    const basicError = await applyBasicFields(user, req.body);
    if (basicError) {
      return res.status(400).json({ success: false, message: basicError });
    }

    const {
      college,
      collegeState,
      university,
      degree,
      programCategory,
      degreeTitle,
      specialization,
      graduationYear,
      cgpa,
      headline,
      skills,
      availability,
      linkedinUrl,
      resumeUrl,
    } = req.body;
    let { codingProfiles } = req.body;

    // Flat linkedinUrl / resumeUrl aliases from the My Profile form
    if (linkedinUrl !== undefined || resumeUrl !== undefined) {
      codingProfiles = { ...(codingProfiles && typeof codingProfiles === 'object' ? codingProfiles : {}) };
      if (linkedinUrl !== undefined) codingProfiles.linkedinUrl = String(linkedinUrl);
      if (resumeUrl !== undefined) codingProfiles.resumeUrl = String(resumeUrl);
    }

    const VALID_AVAILABILITY = ['Open to Internships', 'Open to Full-Time', 'Freelance / Projects', 'Not Looking'];
    if (availability !== undefined && !VALID_AVAILABILITY.includes(availability)) {
      return res.status(400).json({ success: false, message: 'Invalid availability status.' });
    }

    if (college !== undefined) user.studentProfile.college = college.trim();
    if (collegeState !== undefined) user.studentProfile.collegeState = collegeState.trim();
    if (university !== undefined) user.studentProfile.university = university.trim();
    if (degree !== undefined) user.studentProfile.degree = degree.trim();
    if (programCategory !== undefined) user.studentProfile.programCategory = programCategory.trim();
    if (degreeTitle !== undefined) user.studentProfile.degreeTitle = degreeTitle.trim();
    if (specialization !== undefined) user.studentProfile.specialization = specialization.trim();
    if (graduationYear !== undefined) {
      user.studentProfile.graduationYear = graduationYear ? Number(graduationYear) : undefined;
    }
    if (cgpa !== undefined) user.studentProfile.cgpa = cgpa.trim();
    if (headline !== undefined) user.studentProfile.headline = headline.trim();
    if (availability !== undefined) user.studentProfile.availability = availability;

    if (skills !== undefined) {
      const rawList = Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',')
        : [];
      const seen = new Set();
      const cleanSkills = [];
      for (const item of rawList) {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          const lower = trimmed.toLowerCase();
          if (trimmed.length > 0 && !seen.has(lower)) {
            seen.add(lower);
            cleanSkills.push(trimmed);
          }
        }
      }
      user.studentProfile.skills = cleanSkills;
    }

    if (codingProfiles && typeof codingProfiles === 'object') {
      if (!user.studentProfile.codingProfiles) {
        user.studentProfile.codingProfiles = {};
      }
      if (!user.studentProfile.leetcode) {
        user.studentProfile.leetcode = {};
      }
      const cp = user.studentProfile.codingProfiles;

      // ----------------------------------------------------------------
      // ANTI-CHEAT: Completely ignore manually-sent solved counts or
      // verification flags. Solved stats and verified flags can ONLY
      // be set via verified challenge sync.
      // ----------------------------------------------------------------

      // External developer links (allowed directly, never grants LinkedIn verification)
      if (codingProfiles.githubUrl !== undefined) cp.githubUrl = codingProfiles.githubUrl.trim();
      if (codingProfiles.linkedinUrl !== undefined) {
        const nextUrl = codingProfiles.linkedinUrl.trim();
        cp.linkedinUrl = nextUrl;
        user.studentProfile.linkedinUrl = nextUrl;
        const parsedLi = extractCleanLinkedInSlug(nextUrl);
        if (!nextUrl) {
          user.studentProfile.linkedin = {
            slug: '',
            profileUrl: '',
            ownershipVerified: false,
            verifiedVia: '',
            lastSyncedAt: null,
          };
        } else if (
          parsedLi &&
          parsedLi.slug !== (user.studentProfile.linkedin?.slug || '').toLowerCase()
        ) {
          user.studentProfile.linkedin = {
            slug: parsedLi.slug,
            profileUrl: parsedLi.profileUrl,
            ownershipVerified: false,
            verifiedVia: '',
            lastSyncedAt: null,
          };
        }
      }
      if (codingProfiles.hackerrankUrl !== undefined) cp.hackerrankUrl = codingProfiles.hackerrankUrl.trim();
      if (codingProfiles.resumeUrl !== undefined) cp.resumeUrl = codingProfiles.resumeUrl.trim();
    }

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    if (isProfileCompleteForLoyalty(user)) {
      const award = await awardLoyaltyPoints({
        userId: user._id,
        points: 50,
        reason: 'Completed Student Profile setup',
        eventKey: 'profile_complete',
      });
      if (award) {
        user.loyaltyPoints = award.loyaltyPoints;
        user.pointsHistory = award.pointsHistory;
      }
    }

    res.status(200).json({
      success: true,
      message: 'Student profile updated successfully.',
      user: serializeUser(user),
      data: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email || '',
        role: user.role,
        status: user.status,
        location: user.location || null,
        locationLabel: user.locationLabel || '',
        studentProfile: user.studentProfile,
      },
    });
  } catch (error) {
    console.error('UpdateStudentProfile Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating student profile.' });
  }
};

// =============================================================================
// @desc    Add a project to student portfolio
// @route   POST /api/students/projects
// @access  Private — Student only
// =============================================================================
const addProject = async (req, res) => {
  try {
    const { title, description, techStack, repoUrl, liveUrl } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Project title is required.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (!user.studentProfile) user.studentProfile = {};
    if (!user.studentProfile.projects) user.studentProfile.projects = [];

    const techArray = Array.isArray(techStack)
      ? techStack.map((t) => t.trim()).filter(Boolean)
      : typeof techStack === 'string'
      ? techStack.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    user.studentProfile.projects.unshift({
      title: title.trim(),
      description: (description || '').trim(),
      techStack: techArray,
      repoUrl: (repoUrl || '').trim(),
      liveUrl: (liveUrl || '').trim(),
    });

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Project added to portfolio (+50 Arena XP).',
      data: {
        projects: user.studentProfile.projects,
        arenaScore: user.studentProfile.arenaScore,
      },
    });
  } catch (error) {
    console.error('AddProject Error:', error);
    res.status(500).json({ success: false, message: 'Server error adding project.' });
  }
};

// =============================================================================
// @desc    Delete a project from student portfolio
// @route   DELETE /api/students/projects/:projectId
// @access  Private — Student only
// =============================================================================
const deleteProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const user = await User.findById(req.user._id);

    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    user.studentProfile.projects = (user.studentProfile.projects || []).filter(
      (p) => p._id.toString() !== projectId
    );

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Project removed from portfolio.',
      data: {
        projects: user.studentProfile.projects,
        arenaScore: user.studentProfile.arenaScore,
      },
    });
  } catch (error) {
    console.error('DeleteProject Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting project.' });
  }
};

// =============================================================================
// @desc    Add an achievement/certification to student portfolio
// @route   POST /api/students/achievements
// @access  Private — Student only
// =============================================================================
async function saveCertificationFile(file) {
  if (!file) return { url: '', name: '' };
  const mime = String(file.mimetype || '').toLowerCase();
  const isPdf = mime === 'application/pdf';
  const originalName = (file.originalname || '').trim().slice(0, 140);
  try {
    const uploaded = await uploadBufferToCloudinary(file.buffer, {
      folder: 'jobmatch/certifications',
      resourceType: isPdf ? 'raw' : 'image',
      isDocument: isPdf,
    });
    return { url: uploaded.secureUrl, name: originalName };
  } catch (err) {
    if (err?.statusCode !== 503) throw err;
    const extMap = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'application/pdf': '.pdf',
    };
    const ext = extMap[mime] || '.pdf';
    const dir = path.join(__dirname, '..', 'uploads', 'certifications');
    await fs.promises.mkdir(dir, { recursive: true });
    const filename = `cert_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    await fs.promises.writeFile(path.join(dir, filename), file.buffer);
    return { url: `/uploads/certifications/${filename}`, name: originalName };
  }
}

const addAchievement = async (req, res) => {
  try {
    const { title, issuer, year, credentialUrl } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Achievement title is required.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (!user.studentProfile) user.studentProfile = {};
    if (!user.studentProfile.achievements) user.studentProfile.achievements = [];

    const uploadedFile = req.file ? await saveCertificationFile(req.file) : { url: '', name: '' };

    user.studentProfile.achievements.unshift({
      title: title.trim(),
      issuer: (issuer || '').trim(),
      year: (year || '').trim(),
      credentialUrl: (credentialUrl || '').trim(),
      credentialFileUrl: uploadedFile.url,
      credentialFileName: uploadedFile.name,
    });

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    res.status(201).json({
      success: true,
      message: 'Achievement added (+30 Arena XP).',
      data: {
        achievements: user.studentProfile.achievements,
        arenaScore: user.studentProfile.arenaScore,
      },
    });
  } catch (error) {
    console.error('AddAchievement Error:', error);
    res.status(500).json({ success: false, message: 'Server error adding achievement.' });
  }
};

// =============================================================================
// @desc    Delete an achievement from student portfolio
// @route   DELETE /api/students/achievements/:achievementId
// @access  Private — Student only
// =============================================================================
const deleteAchievement = async (req, res) => {
  try {
    const { achievementId } = req.params;
    const user = await User.findById(req.user._id);

    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    const existing = (user.studentProfile.achievements || []).find(
      (a) => a._id.toString() === achievementId
    );
    if (existing?.credentialFileUrl) {
      deleteFromCloudinaryByUrl(existing.credentialFileUrl);
    }

    user.studentProfile.achievements = (user.studentProfile.achievements || []).filter(
      (a) => a._id.toString() !== achievementId
    );

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Achievement removed.',
      data: {
        achievements: user.studentProfile.achievements,
        arenaScore: user.studentProfile.arenaScore,
      },
    });
  } catch (error) {
    console.error('DeleteAchievement Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting achievement.' });
  }
};

// =============================================================================
// @desc    Get Student Arena Leaderboard (Weekly-Resetting Mon 00:00 IST or All-Time)
// @route   GET /api/students/leaderboard
// @access  Private — Student, Employer, Admin
// =============================================================================
const getLeaderboard = async (req, res) => {
  try {
    const { skill, availability, search } = req.query;
    const period = req.query.period === 'alltime' ? 'alltime' : 'weekly';
    const now = new Date();
    const currentWeekKey = getCurrentIstWeekKey(now);
    const prevWeekKey = getPreviousIstWeekKey(now);

    const query = {
      role: 'student',
      status: 'active',
    };

    if (skill && skill.trim()) {
      query['studentProfile.skills'] = { $regex: skill.trim(), $options: 'i' };
    }

    if (availability && availability.trim() && availability !== 'all') {
      query['studentProfile.availability'] = availability.trim();
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { 'studentProfile.college': { $regex: s, $options: 'i' } },
        { 'studentProfile.headline': { $regex: s, $options: 'i' } },
        { 'studentProfile.skills': { $regex: s, $options: 'i' } },
      ];
    }

    const students = await User.find(query)
      .select('-password -__v')
      .lean();

    const bulkRolloverOps = [];
    let bestPrevCandidate = null;

    const enrichedStudents = students.map((std) => {
      const weekly = computeWeeklyStats(std, now);
      if (weekly.rolledOver && weekly.nextWeeklyArena) {
        bulkRolloverOps.push({
          updateOne: {
            filter: { _id: std._id },
            update: { $set: { 'studentProfile.weeklyArena': weekly.nextWeeklyArena } },
          },
        });
        if (
          weekly.archivedWeekKey === prevWeekKey &&
          weekly.archivedXP > 0 &&
          (!bestPrevCandidate || weekly.archivedXP > bestPrevCandidate.weeklyXP)
        ) {
          bestPrevCandidate = {
            weekKey: prevWeekKey,
            student: std._id,
            name: std.name,
            college: std.studentProfile?.college || '',
            avatarUrl: std.avatarUrl || '',
            weeklyXP: weekly.archivedXP,
            weeklySolved: weekly.archivedSolved,
            weeklyRepos: weekly.archivedRepos,
            weeklyProjects: weekly.archivedProjects,
          };
        }
      }

      const sc = computePerformanceScorecard(std);
      return {
        ...std,
        weeklyXP: weekly.weeklyXP,
        weeklySolved: weekly.weeklySolved,
        weeklyRepos: weekly.weeklyRepos,
        weeklyProjects: weekly.weeklyProjects,
        allTimeXP: weekly.allTimeXP,
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
      };
    });

    // Persist rolled-over weekly baselines cleanly in a single batch
    if (bulkRolloverOps.length > 0) {
      await User.bulkWrite(bulkRolloverOps, { ordered: false }).catch((e) =>
        console.warn('Weekly rollover bulkWrite warning:', e.message)
      );
    }

    // Snapshot previous week's #1 champion if newly rolled over
    if (bestPrevCandidate) {
      const existingWinner = await WeeklyWinner.findOne({ weekKey: prevWeekKey }).lean();
      if (!existingWinner || bestPrevCandidate.weeklyXP > (existingWinner.weeklyXP || 0)) {
        await WeeklyWinner.findOneAndUpdate(
          { weekKey: prevWeekKey },
          { $set: { ...bestPrevCandidate, recordedAt: now } },
          { upsert: true, new: true }
        ).catch((e) => console.warn('WeeklyWinner snapshot warning:', e.message));
      }
    }

    // Sort by selected leaderboard period
    enrichedStudents.sort((a, b) => {
      if (period === 'alltime') {
        if ((b.allTimeXP || 0) !== (a.allTimeXP || 0)) {
          return (b.allTimeXP || 0) - (a.allTimeXP || 0);
        }
        if ((b.weeklyXP || 0) !== (a.weeklyXP || 0)) {
          return (b.weeklyXP || 0) - (a.weeklyXP || 0);
        }
      } else {
        if ((b.weeklyXP || 0) !== (a.weeklyXP || 0)) {
          return (b.weeklyXP || 0) - (a.weeklyXP || 0);
        }
        if ((b.weeklySolved || 0) !== (a.weeklySolved || 0)) {
          return (b.weeklySolved || 0) - (a.weeklySolved || 0);
        }
        if ((b.allTimeXP || 0) !== (a.allTimeXP || 0)) {
          return (b.allTimeXP || 0) - (a.allTimeXP || 0);
        }
      }
      return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    });

    const rankedStudents = enrichedStudents.map((std, idx) => ({
      ...std,
      rank: idx + 1,
    }));

    const lastWeekChampion =
      (await WeeklyWinner.findOne({ weekKey: prevWeekKey }).lean()) ||
      (await WeeklyWinner.findOne().sort({ weekKey: -1 }).lean());

    res.status(200).json({
      success: true,
      period,
      weekKey: currentWeekKey,
      nextResetLabel: 'Resets Monday 12:00 AM IST',
      lastWeekChampion: lastWeekChampion || null,
      count: rankedStudents.length,
      students: rankedStudents,
      data: rankedStudents,
    });
  } catch (error) {
    console.error('GetLeaderboard Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching leaderboard.' });
  }
};

// =============================================================================
// @desc    Toggle peer/employer endorsement for a student
// @route   POST /api/students/:id/endorse
// @access  Private — Student or Employer
// =============================================================================
const toggleEndorseStudent = async (req, res) => {
  try {
    const targetStudentId = req.params.id;
    const currentUserId = req.user._id.toString();

    if (targetStudentId === currentUserId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot endorse yourself.',
      });
    }

    const student = await User.findById(targetStudentId);

    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (!student.studentProfile) student.studentProfile = {};
    if (!student.studentProfile.endorsements) student.studentProfile.endorsements = [];

    const alreadyEndorsed = student.studentProfile.endorsements.some(
      (id) => id.toString() === currentUserId
    );

    if (alreadyEndorsed) {
      student.studentProfile.endorsements = student.studentProfile.endorsements.filter(
        (id) => id.toString() !== currentUserId
      );
    } else {
      student.studentProfile.endorsements.push(req.user._id);
    }

    student.studentProfile.arenaScore = recalcArenaScore(student.studentProfile);
    student.markModified('studentProfile');
    await student.save();

    res.status(200).json({
      success: true,
      endorsed: !alreadyEndorsed,
      endorsementCount: student.studentProfile.endorsements.length,
      arenaScore: student.studentProfile.arenaScore,
      message: !alreadyEndorsed
        ? 'Endorsement added (+15 Arena XP).'
        : 'Endorsement removed.',
    });
  } catch (error) {
    console.error('ToggleEndorseStudent Error:', error);
    res.status(500).json({ success: false, message: 'Server error toggling endorsement.' });
  }
};

// =============================================================================
// Helper — Clean & Normalize GitHub Username / Profile URL
// =============================================================================
function extractCleanGitHubHandle(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return '';
  let clean = rawInput.trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .trim();
  return clean;
}

// =============================================================================
// Helper — HTTPS GET with timeout, used for GitHub REST API calls
// =============================================================================
function httpsGet(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: 'GET',
      headers: {
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'LocalJobPortal-StudentArena',
        ...headers,
      },
      timeout: 10000,
    };
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, body });
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('GitHub API request timed out.')); });
    req.end();
  });
}

// =============================================================================
// @desc    Step 1: Initiate GitHub Account Ownership Verification Challenge
// @route   POST /api/students/github/init-verification
// @access  Private — Student only
// =============================================================================
const initGitHubVerification = async (req, res) => {
  try {
    const { username: rawUsername } = req.body;
    const cleanUsername = extractCleanGitHubHandle(rawUsername);

    if (!cleanUsername) {
      return res.status(400).json({ success: false, message: 'Please provide a GitHub username or profile URL.' });
    }

    // GitHub username regex: 1–39 chars, alphanumeric or single hyphens, no leading/trailing hyphen
    if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid GitHub username. Only letters, digits, and hyphens (1–39 chars, no leading/trailing hyphen) are allowed.',
      });
    }

    // Duplicate handle guard — prevent claiming an already-verified handle
    const existing = await User.findOne({
      _id: { $ne: req.user._id },
      role: 'student',
      'studentProfile.github.ownershipVerified': true,
      'studentProfile.github.username': new RegExp('^' + cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'),
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'This GitHub account is already linked to another portal user.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user || !user.studentProfile) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const verificationSlug = await ensureStudentVerificationSlug(user);

    if (!user.studentProfile.github) user.studentProfile.github = {};
    user.studentProfile.github.pendingUsername = cleanUsername;
    user.markModified('studentProfile');
    await user.save();

    const clientOrigin = process.env.CLIENT_URL || req.headers.origin || 'http://localhost:5173';
    const verificationUrl = `${clientOrigin}/verify/${verificationSlug}`;

    return res.status(200).json({
      success: true,
      username: cleanUsername,
      verificationSlug,
      verificationUrl,
      message: 'Portfolio verification link ready! Add it to your GitHub Profile Settings -> Website, then click Verify & Sync.',
    });
  } catch (error) {
    console.error('initGitHubVerification Error:', error);
    res.status(500).json({ success: false, message: 'Server error generating GitHub verification link.' });
  }
};

// =============================================================================
// @desc    Step 2: Verify GitHub Website Ownership & Sync Real Stats
// @route   POST /api/students/github/sync
// @access  Private — Student only
// =============================================================================
const verifyAndSyncGitHub = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || !user.studentProfile) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const gh = user.studentProfile.github || {};
    const isAlreadyVerifiedSameHandle = gh.ownershipVerified === true;
    const targetUsername = isAlreadyVerifiedSameHandle
      ? gh.username
      : (gh.pendingUsername || '').trim();

    if (!targetUsername) {
      return res.status(400).json({
        success: false,
        message: 'No pending GitHub username found. Please start Step 1 again.',
      });
    }

    // Duplicate handle guard
    if (!isAlreadyVerifiedSameHandle) {
      const existing = await User.findOne({
        _id: { $ne: req.user._id },
        role: 'student',
        'studentProfile.github.ownershipVerified': true,
        'studentProfile.github.username': new RegExp('^' + targetUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'),
      });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'This GitHub account is already linked to another portal user.',
        });
      }
    }

    const verificationSlug = await ensureStudentVerificationSlug(user);
    const clientOrigin = process.env.CLIENT_URL || req.headers.origin || 'http://localhost:5173';
    const verificationUrl = `${clientOrigin}/verify/${verificationSlug}`;

    // Fetch GitHub public profile
    const profileResp = await httpsGet(`https://api.github.com/users/${encodeURIComponent(targetUsername)}`);

    if (profileResp.statusCode === 404) {
      return res.status(404).json({ success: false, message: `GitHub user "${targetUsername}" not found. Check the username and try again.` });
    }
    if (profileResp.statusCode === 403 || profileResp.statusCode === 429) {
      return res.status(503).json({ success: false, message: 'GitHub API rate limit reached. Please try again in a few minutes.' });
    }
    if (profileResp.statusCode !== 200) {
      return res.status(502).json({ success: false, message: 'Could not reach GitHub API. Please try again shortly.' });
    }

    const profileData = JSON.parse(profileResp.body);

    // Ownership Verification Rules:
    // 1. isAlreadyVerifiedSameHandle: already verified
    // 2. matchedWebsite: profileData.blog contains verificationSlug
    // 3. matchedLeetCodeCrossLink: student has verified LeetCode AND LeetCode's githubUrl matches targetUsername
    const blogUrl = (profileData.blog || '').trim().toLowerCase();
    const slugLower = verificationSlug.toLowerCase();
    const matchedWebsite = blogUrl.includes(slugLower);

    const isLcVerified = Boolean(user.studentProfile?.leetcode?.ownershipVerified);
    const lcGithub = (user.studentProfile?.codingProfiles?.githubUrl || '').toLowerCase();
    const matchedLeetCodeCrossLink = Boolean(
      isLcVerified &&
      (lcGithub.endsWith(`/${targetUsername.toLowerCase()}`) || lcGithub.includes(`github.com/${targetUsername.toLowerCase()}`))
    );

    if (!isAlreadyVerifiedSameHandle && !matchedWebsite && !matchedLeetCodeCrossLink) {
      return res.status(400).json({
        success: false,
        linkMissing: true,
        verificationSlug,
        verificationUrl,
        message: 'Website link not detected on your GitHub profile yet. Open GitHub Profile Settings -> Website, paste your verification link, save, and click Verify again.',
      });
    }

    // Fetch public repos to compute totalStars & topLanguages
    const reposResp = await httpsGet(
      `https://api.github.com/users/${encodeURIComponent(targetUsername)}/repos?per_page=100&sort=updated`
    );

    let totalStars = 0;
    const langCount = {};

    if (reposResp.statusCode === 200) {
      const repos = JSON.parse(reposResp.body);
      repos.forEach((repo) => {
        if (!repo.fork) {
          totalStars += repo.stargazers_count || 0;
          if (repo.language) {
            langCount[repo.language] = (langCount[repo.language] || 0) + 1;
          }
        }
      });
    }

    const topLanguages = Object.entries(langCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 4)
      .map(([lang]) => lang);

    // Persist to studentProfile.github
    if (!user.studentProfile.github) user.studentProfile.github = {};
    const isNewVerification = !isAlreadyVerifiedSameHandle;

    user.studentProfile.github.username = profileData.login;
    user.studentProfile.github.profileUrl = profileData.html_url;
    user.studentProfile.github.ownershipVerified = true;
    user.studentProfile.github.publicRepos = profileData.public_repos || 0;
    user.studentProfile.github.totalStars = totalStars;
    user.studentProfile.github.followers = profileData.followers || 0;
    user.studentProfile.github.topLanguages = topLanguages;
    user.studentProfile.github.lastSyncedAt = new Date();
    user.studentProfile.github.pendingUsername = '';

    // Also keep backward-compat githubUrl
    if (!user.studentProfile.codingProfiles) user.studentProfile.codingProfiles = {};
    user.studentProfile.codingProfiles.githubUrl = profileData.html_url;

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    // First-Time Link & Weekly Baseline Guard for GitHub repos
    const ghSyncTime = new Date();
    const ghWeekKey = getCurrentIstWeekKey(ghSyncTime);
    if (!user.studentProfile.weeklyArena || user.studentProfile.weeklyArena.weekKey !== ghWeekKey) {
      const rolled = computeWeeklyStats(user, ghSyncTime);
      if (rolled.nextWeeklyArena) {
        user.studentProfile.weeklyArena = rolled.nextWeeklyArena;
      }
    }
    if (isNewVerification) {
      user.studentProfile.weeklyArena.weekKey = ghWeekKey;
      user.studentProfile.weeklyArena.baselineGitHubRepos = profileData.public_repos || 0;
      user.studentProfile.weeklyArena.lastUpdatedAt = ghSyncTime;
    }

    user.markModified('studentProfile');
    await user.save();

    const message = isNewVerification
      ? (matchedLeetCodeCrossLink
          ? `✓ GitHub account @${profileData.login} auto-verified via your verified LeetCode cross-link! (+15 XP awarded)`
          : `✓ GitHub account @${profileData.login} verified and synced! (+15 XP awarded)`)
      : `✓ Your GitHub stats are up to date! (${profileData.public_repos} repos • ${totalStars} stars)`;

    return res.status(200).json({
      success: true,
      message,
      arenaScore: user.studentProfile.arenaScore,
      data: {
        username: profileData.login,
        profileUrl: profileData.html_url,
        publicRepos: profileData.public_repos || 0,
        totalStars,
        followers: profileData.followers || 0,
        topLanguages,
        ownershipVerified: true,
        lastSyncedAt: user.studentProfile.github.lastSyncedAt,
      },
      studentProfile: user.studentProfile,
    });
  } catch (error) {
    console.error('verifyAndSyncGitHub Error:', error.message);
    res.status(500).json({ success: false, message: 'Server error syncing GitHub stats. Please try again.' });
  }
};

// =============================================================================
// @desc    Unlink verified GitHub profile
// @route   DELETE /api/students/github/unlink
// @access  Private — Student only
// =============================================================================
const unlinkGitHub = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || !user.studentProfile) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    // Reset github sub-object
    user.studentProfile.github = {
      username: '',
      profileUrl: '',
      pendingUsername: '',
      verificationCode: '',
      ownershipVerified: false,
      publicRepos: 0,
      totalStars: 0,
      followers: 0,
      topLanguages: [],
      lastSyncedAt: null,
    };

    // Clear backward-compat githubUrl
    if (user.studentProfile.codingProfiles) {
      user.studentProfile.codingProfiles.githubUrl = '';
    }

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'GitHub profile unlinked successfully.',
      arenaScore: user.studentProfile.arenaScore,
      studentProfile: user.studentProfile,
    });
  } catch (error) {
    console.error('unlinkGitHub Error:', error);
    res.status(500).json({ success: false, message: 'Server error unlinking GitHub profile.' });
  }
};

// =============================================================================
// @desc    Public: Get Verified Student Profile by Slug
// @route   GET /api/students/verify/:slug
// @access  Public
// =============================================================================
const getVerifiedStudentBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    if (!slug) {
      return res.status(400).json({ success: false, message: 'Verification slug is required.' });
    }
    const student = await User.findOne({
      role: 'student',
      'studentProfile.verificationSlug': slug.trim().toLowerCase(),
    }).select(
      'name studentProfile.college studentProfile.degree studentProfile.headline studentProfile.verificationSlug studentProfile.leetcode studentProfile.github studentProfile.codingProfiles studentProfile.arenaScore studentProfile.skills'
    );

    if (!student) {
      return res.status(404).json({ success: false, message: 'Verified student profile not found.' });
    }

    const sp = student.studentProfile || {};
    return res.status(200).json({
      success: true,
      student: {
        name: student.name,
        college: sp.college || '',
        degree: sp.degree || '',
        headline: sp.headline || '',
        verificationSlug: sp.verificationSlug || slug,
        arenaScore: sp.arenaScore || 0,
        skills: sp.skills || [],
        leetcode: {
          username: sp.leetcode?.username || '',
          ownershipVerified: Boolean(sp.leetcode?.ownershipVerified),
          totalSolved: sp.leetcode?.totalSolved || 0,
          easySolved: sp.leetcode?.easySolved || 0,
          mediumSolved: sp.leetcode?.mediumSolved || 0,
          hardSolved: sp.leetcode?.hardSolved || 0,
          ranking: sp.leetcode?.ranking || 0,
        },
        github: {
          username: sp.github?.username || '',
          ownershipVerified: Boolean(sp.github?.ownershipVerified),
          publicRepos: sp.github?.publicRepos || 0,
          totalStars: sp.github?.totalStars || 0,
          followers: sp.github?.followers || 0,
          topLanguages: sp.github?.topLanguages || [],
        },
      },
    });
  } catch (error) {
    console.error('getVerifiedStudentBySlug Error:', error);
    return res.status(500).json({ success: false, message: 'Server error retrieving verification profile.' });
  }
};

// =============================================================================
// Helper — Extract & Normalize LinkedIn Slug (/in/<slug>)
// =============================================================================
function extractCleanLinkedInSlug(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  let clean = rawInput.trim();
  if (!clean) return null;

  clean = clean
    .replace(/^https?:\/\//i, '')
    .replace(/^(?:[a-z0-9-]+\.)?linkedin\.com\/in\//i, '')
    .replace(/^in\//i, '')
    .replace(/^@/, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .trim();

  // Reject if nested path segments remain (e.g., company/foo or extra /details)
  if (clean.includes('/')) {
    clean = clean.split('/')[0].trim();
  }

  if (!/^[a-zA-Z0-9-]{3,100}$/.test(clean)) {
    return null;
  }

  const slug = clean.toLowerCase();
  return {
    slug,
    profileUrl: `https://www.linkedin.com/in/${slug}`,
  };
}

// =============================================================================
// Helper — Fetch LinkedIn URL from a Verified LeetCode Account (GraphQL, 6s)
// =============================================================================
async function fetchLeetCodeLinkedInUrl(leetcodeUsername) {
  if (!leetcodeUsername) return '';
  const graphqlBody = JSON.stringify({
    query: `
      query getUserLinkedIn($username: String!) {
        matchedUser(username: $username) {
          linkedinUrl
        }
      }
    `,
    variables: { username: leetcodeUsername },
  });

  try {
    const rawText = await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: 'leetcode.com',
          path: '/graphql',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(graphqlBody),
            Referer: 'https://leetcode.com',
            Origin: 'https://leetcode.com',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
          timeout: 6000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve(data));
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('LeetCode LinkedIn lookup timed out'));
      });
      req.write(graphqlBody);
      req.end();
    });

    const json = JSON.parse(rawText);
    return json?.data?.matchedUser?.linkedinUrl || '';
  } catch (err) {
    console.warn('fetchLeetCodeLinkedInUrl skipped:', err.message);
    return '';
  }
}

// =============================================================================
// Helper — Fetch LinkedIn URL from a Verified GitHub Account (social_accounts)
// =============================================================================
async function fetchGitHubLinkedInUrl(githubUsername) {
  if (!githubUsername) return '';
  try {
    const rawText = await new Promise((resolve, reject) => {
      const req = https.get(
        {
          hostname: 'api.github.com',
          path: `/users/${encodeURIComponent(githubUsername)}/social_accounts`,
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'JobMatch-Portal',
          },
          timeout: 6000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve({ statusCode: res.statusCode, data }));
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('GitHub social_accounts lookup timed out'));
      });
    });

    if (rawText.statusCode && rawText.statusCode >= 400) return '';
    const accounts = JSON.parse(rawText.data);
    if (!Array.isArray(accounts)) return '';

    const match = accounts.find(
      (acc) =>
        String(acc?.provider || '').toLowerCase() === 'linkedin' ||
        String(acc?.url || '').toLowerCase().includes('linkedin.com/in/')
    );
    return match?.url || '';
  } catch (err) {
    console.warn('fetchGitHubLinkedInUrl skipped:', err.message);
    return '';
  }
}

// =============================================================================
// @desc    Verify & Sync LinkedIn Profile via Verified LeetCode / GitHub Cross-Link
// @route   POST /api/students/linkedin/sync
// @access  Private — Student only
// =============================================================================
const verifyAndSyncLinkedIn = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (!user.studentProfile) user.studentProfile = {};
    if (!user.studentProfile.codingProfiles) user.studentProfile.codingProfiles = {};
    const sp = user.studentProfile;

    const rawInput = typeof req.body?.linkedinUrl === 'string' ? req.body.linkedinUrl.trim() : '';
    let parsedRequested = null;
    if (rawInput) {
      parsedRequested = extractCleanLinkedInSlug(rawInput);
      if (!parsedRequested) {
        return res.status(400).json({
          success: false,
          message:
            'Invalid LinkedIn URL or handle. Enter linkedin.com/in/your-name or a valid slug (3–100 letters, numbers, or hyphens).',
        });
      }
    }

    // Query verified cross-link sources in parallel
    const hasVerifiedLC = Boolean(sp.leetcode?.ownershipVerified && sp.leetcode?.username);
    const hasVerifiedGH = Boolean(sp.github?.ownershipVerified && sp.github?.username);

    const [lcRawUrl, ghRawUrl] = await Promise.all([
      hasVerifiedLC ? fetchLeetCodeLinkedInUrl(sp.leetcode.username) : Promise.resolve(''),
      hasVerifiedGH ? fetchGitHubLinkedInUrl(sp.github.username) : Promise.resolve(''),
    ]);

    const lcParsed = extractCleanLinkedInSlug(lcRawUrl);
    const ghParsed = extractCleanLinkedInSlug(ghRawUrl);

    const detectedSources = [];
    if (lcParsed) detectedSources.push({ source: 'leetcode', ...lcParsed });
    if (ghParsed) detectedSources.push({ source: 'github', ...ghParsed });

    let targetSlug = '';
    let targetProfileUrl = '';
    let verifiedVia = '';
    let isVerified = false;

    if (parsedRequested) {
      const matched = detectedSources.find((src) => src.slug === parsedRequested.slug);
      if (matched) {
        targetSlug = matched.slug;
        targetProfileUrl = matched.profileUrl;
        verifiedVia = matched.source;
        isVerified = true;
      } else {
        // Graceful fallback: save as Linked (Unverified) with 0 XP bonus
        sp.linkedin = {
          slug: parsedRequested.slug,
          profileUrl: parsedRequested.profileUrl,
          ownershipVerified: false,
          verifiedVia: '',
          lastSyncedAt: new Date(),
        };
        sp.linkedinUrl = parsedRequested.profileUrl;
        sp.codingProfiles.linkedinUrl = parsedRequested.profileUrl;
        sp.arenaScore = recalcArenaScore(sp);
        user.markModified('studentProfile');
        await user.save();

        return res.status(200).json({
          success: true,
          verified: false,
          message:
            'LinkedIn URL saved! Add it to your LeetCode or GitHub profile settings and click Verify to unlock +10 XP.',
          user: serializeUser(user),
          studentProfile: user.studentProfile,
        });
      }
    } else {
      // 1-click Auto-Detect from verified LeetCode or GitHub
      if (detectedSources.length > 0) {
        const chosen = detectedSources[0];
        targetSlug = chosen.slug;
        targetProfileUrl = chosen.profileUrl;
        verifiedVia = chosen.source;
        isVerified = true;
      } else {
        return res.status(400).json({
          success: false,
          message:
            'No LinkedIn profile detected on your verified LeetCode or GitHub account yet. Add your LinkedIn link there or paste your LinkedIn URL below.',
        });
      }
    }

    // Duplicate Handle Guard: prevent two accounts verifying the same LinkedIn slug
    if (isVerified) {
      const existingOwner = await User.findOne({
        _id: { $ne: req.user._id },
        'studentProfile.linkedin.ownershipVerified': true,
        'studentProfile.linkedin.slug': targetSlug,
      })
        .select('_id')
        .lean();

      if (existingOwner) {
        return res.status(409).json({
          success: false,
          message: 'This LinkedIn profile is already verified by another student account.',
        });
      }
    }

    sp.linkedin = {
      slug: targetSlug,
      profileUrl: targetProfileUrl,
      ownershipVerified: true,
      verifiedVia,
      lastSyncedAt: new Date(),
    };
    sp.linkedinUrl = targetProfileUrl;
    sp.codingProfiles.linkedinUrl = targetProfileUrl;
    sp.arenaScore = recalcArenaScore(sp);
    user.markModified('studentProfile');
    await user.save();

    return res.status(200).json({
      success: true,
      verified: true,
      verifiedVia,
      message: `LinkedIn verified via ${verifiedVia === 'leetcode' ? 'LeetCode' : 'GitHub'} (+10 XP)!`,
      user: serializeUser(user),
      studentProfile: user.studentProfile,
    });
  } catch (error) {
    console.error('verifyAndSyncLinkedIn Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error verifying LinkedIn profile. Please try again.',
    });
  }
};

// =============================================================================
// @desc    Unlink LinkedIn profile (deducts +10 XP bonus if previously verified)
// @route   DELETE /api/students/linkedin/unlink
// @access  Private — Student only
// =============================================================================
const unlinkLinkedIn = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (!user.studentProfile) user.studentProfile = {};
    user.studentProfile.linkedin = {
      slug: '',
      profileUrl: '',
      ownershipVerified: false,
      verifiedVia: '',
      lastSyncedAt: null,
    };
    user.studentProfile.linkedinUrl = '';
    if (user.studentProfile.codingProfiles) {
      user.studentProfile.codingProfiles.linkedinUrl = '';
    }

    user.studentProfile.arenaScore = recalcArenaScore(user.studentProfile);

    user.markModified('studentProfile');
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'LinkedIn profile unlinked successfully.',
      user: serializeUser(user),
      studentProfile: user.studentProfile,
    });
  } catch (error) {
    console.error('unlinkLinkedIn Error:', error);
    return res.status(500).json({ success: false, message: 'Server error unlinking LinkedIn profile.' });
  }
};

module.exports = {
  extractCleanLinkedInSlug,
  initLeetCodeVerification,
  syncLeetCodeStats,
  unlinkLeetCode,
  initGitHubVerification,
  verifyAndSyncGitHub,
  unlinkGitHub,
  verifyAndSyncLinkedIn,
  unlinkLinkedIn,
  getVerifiedStudentBySlug,
  updateStudentProfile,
  addProject,
  deleteProject,
  addAchievement,
  deleteAchievement,
  getLeaderboard,
  toggleEndorseStudent,
};
