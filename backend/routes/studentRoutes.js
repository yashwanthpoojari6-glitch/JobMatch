const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  handleResumeUpload,
  handleDocumentOrImageUpload,
} = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const User = require('../models/User');
const { serializeUser } = require('../utils/profileHelpers');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');

// POST   /api/students/resume               — Upload or replace student PDF resume
router.post('/resume', protect, authorize('student'), uploadLimiter, handleResumeUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please choose a valid PDF resume file (max 5 MB).',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/resumes',
      resourceType: 'auto',
      isDocument: true,
    });

    const previousResumeUrl =
      user.resumeUrl || user.studentProfile?.codingProfiles?.resumeUrl || '';

    user.resumeUrl = uploaded.rawSecureUrl || uploaded.secureUrl;
    user.resumeFileName =
      String(req.file.originalname || 'Resume.pdf')
        .trim()
        .slice(0, 180) || 'Resume.pdf';
    user.resumeUpdatedAt = new Date();

    if (!user.studentProfile) user.studentProfile = {};
    if (!user.studentProfile.codingProfiles) user.studentProfile.codingProfiles = {};
    user.studentProfile.codingProfiles.resumeUrl = user.resumeUrl;
    user.markModified('studentProfile');

    await user.save();

    if (previousResumeUrl && previousResumeUrl !== user.resumeUrl) {
      deleteFromCloudinaryByUrl(previousResumeUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Resume uploaded successfully!',
      resumeUrl: user.resumeUrl,
      resumeFileName: user.resumeFileName,
      resumeUpdatedAt: user.resumeUpdatedAt,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('UploadStudentResume Error:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? error.message : 'Server error uploading resume PDF.',
    });
  }
});

// DELETE /api/students/resume               — Clear student PDF resume
router.delete('/resume', protect, authorize('student'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    const previousResumeUrl =
      user.resumeUrl || user.studentProfile?.codingProfiles?.resumeUrl || '';

    user.resumeUrl = '';
    user.resumeFileName = '';
    user.resumeUpdatedAt = null;

    if (user.studentProfile?.codingProfiles) {
      user.studentProfile.codingProfiles.resumeUrl = '';
      user.markModified('studentProfile');
    }

    await user.save();

    if (previousResumeUrl) {
      deleteFromCloudinaryByUrl(previousResumeUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Resume removed.',
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('DeleteStudentResume Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error removing resume.',
    });
  }
});

// POST   /api/students/leetcode/init-verification — Generate unique challenge code for bio verification
router.post('/leetcode/init-verification', protect, authorize('student'), initLeetCodeVerification);

// POST   /api/students/leetcode/sync        — Verify ownership & sync LeetCode stats (anti-cheat)
router.post('/leetcode/sync', protect, authorize('student'), syncLeetCodeStats);

// DELETE /api/students/leetcode/unlink      — Unlink verified LeetCode profile
router.delete('/leetcode/unlink', protect, authorize('student'), unlinkLeetCode);

// POST   /api/students/github/init-verification — Generate GitHub ownership challenge code
router.post('/github/init-verification', protect, authorize('student'), initGitHubVerification);

// POST   /api/students/github/sync          — Verify GitHub bio & sync real stats
router.post('/github/sync', protect, authorize('student'), verifyAndSyncGitHub);

// DELETE /api/students/github/unlink        — Unlink verified GitHub profile
router.delete('/github/unlink', protect, authorize('student'), unlinkGitHub);

// POST   /api/students/linkedin/sync        — Verify & sync LinkedIn via LeetCode/GitHub cross-link
router.post('/linkedin/sync', protect, authorize('student'), verifyAndSyncLinkedIn);

// DELETE /api/students/linkedin/unlink      — Unlink LinkedIn profile
router.delete('/linkedin/unlink', protect, authorize('student'), unlinkLinkedIn);

// GET    /api/students/verify/:slug         — Public verification lookup for LeetCode / GitHub portfolio link
router.get('/verify/:slug', getVerifiedStudentBySlug);

// PUT    /api/students/profile             — Student updates their profile & coding stats
router.put('/profile', protect, authorize('student'), updateStudentProfile);

// POST   /api/students/projects            — Student adds a project
router.post('/projects', protect, authorize('student'), addProject);

// DELETE /api/students/projects/:projectId — Student deletes a project
router.delete('/projects/:projectId', protect, authorize('student'), deleteProject);

// POST   /api/students/achievements        — Student adds an achievement / certification
router.post(
  '/achievements',
  protect,
  authorize('student'),
  uploadLimiter,
  handleDocumentOrImageUpload('credentialFile'),
  addAchievement
);

// DELETE /api/students/achievements/:id    — Student deletes an achievement
router.delete('/achievements/:achievementId', protect, authorize('student'), deleteAchievement);

// GET    /api/students/leaderboard         — View competitive leaderboard (Student, Employer, Admin)
router.get('/leaderboard', protect, authorize('student', 'employer', 'admin'), getLeaderboard);

// POST   /api/students/:id/endorse         — Endorse a student (Student or Employer)
router.post('/:id/endorse', protect, authorize('student', 'employer'), toggleEndorseStudent);

module.exports = router;
