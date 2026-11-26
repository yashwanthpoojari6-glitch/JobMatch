const express = require('express');
const router = express.Router();
const {
  getPlatformStats,
  moderateUser,
  moderateJob,
  getAllUsers,
  getAllJobs,
  deleteUser,
  getWorkerVerifications,
  verifyWorkerIdProof,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

// GET    /api/admin/stats              — Aggregate platform statistics
router.get('/stats', protect, authorize('admin'), getPlatformStats);

// GET    /api/admin/users              — List all users
router.get('/users', protect, authorize('admin'), getAllUsers);

// GET    /api/admin/jobs               — List all jobs
router.get('/jobs', protect, authorize('admin'), getAllJobs);

// PATCH  /api/admin/users/:id/status   — Activate or suspend a user
router.patch('/users/:id/status', protect, authorize('admin'), moderateUser);

// DELETE /api/admin/users/:id          — Permanently delete a user account
router.delete('/users/:id', protect, authorize('admin'), deleteUser);

// PATCH  /api/admin/jobs/:id/moderate  — Flag or unflag a job
router.patch('/jobs/:id/moderate', protect, authorize('admin'), moderateJob);

// GET    /api/admin/worker-verifications       — List worker ID verification queue
router.get('/worker-verifications', protect, authorize('admin'), getWorkerVerifications);

// PATCH  /api/admin/workers/:userId/verify-id  — Approve or reject worker ID proof
router.patch('/workers/:userId/verify-id', protect, authorize('admin'), verifyWorkerIdProof);

module.exports = router;

