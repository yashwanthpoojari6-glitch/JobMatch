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
router.post('/achievements', protect, authorize('student'), addAchievement);

// DELETE /api/students/achievements/:id    — Student deletes an achievement
router.delete('/achievements/:achievementId', protect, authorize('student'), deleteAchievement);

// GET    /api/students/leaderboard         — View competitive leaderboard (Student, Employer, Admin)
router.get('/leaderboard', protect, authorize('student', 'employer', 'admin'), getLeaderboard);

// POST   /api/students/:id/endorse         — Endorse a student (Student or Employer)
router.post('/:id/endorse', protect, authorize('student', 'employer'), toggleEndorseStudent);

module.exports = router;
