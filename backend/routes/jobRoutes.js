const express = require('express');
const router = express.Router();
const {
  createJob,
  getNearbyJobs,
  getEmployerJobs,
  updateJobStatus,
  repostJob,
  toggleBookmark,
  getSavedJobs,
} = require('../controllers/jobController');
const {
  completeShiftApplication,
  rateWorkerForShift,
  rateEmployerForShift,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');

// POST   /api/jobs              – Create a new job (Employer only)
router.post('/', protect, authorize('employer'), createJob);

// GET    /api/jobs/nearby       – Geo-feed of open jobs near worker/student (Worker & Student)
router.get('/nearby', protect, authorize('worker', 'student'), getNearbyJobs);

// GET    /api/jobs/employer     – List employer's own jobs (Employer only)
router.get('/employer', protect, authorize('employer'), getEmployerJobs);

// GET    /api/jobs/saved        – Worker/student bookmarked jobs
// IMPORTANT: declared BEFORE /:id routes to avoid param collision
router.get('/saved', protect, authorize('worker', 'student'), getSavedJobs);

// POST   /api/jobs/:id/repost   – Duplicate a job as a fresh open listing (Employer only)
router.post('/:id/repost', protect, authorize('employer'), repostJob);

// POST   /api/jobs/:id/bookmark – Toggle bookmark for a job (Worker & Student)
router.post('/:id/bookmark', protect, authorize('worker', 'student'), toggleBookmark);

// PATCH  /api/jobs/:id/status   – Update job status (Employer owner or Admin)
router.patch('/:id/status', protect, authorize('employer', 'admin'), updateJobStatus);

// ── Mutual Shift Completion & 2-Way Rating Loop ──────────────────────────────
router.patch('/:jobId/applications/:applicationId/complete', protect, authorize('employer'), completeShiftApplication);
router.post('/:jobId/applications/:applicationId/rate-worker', protect, authorize('employer'), rateWorkerForShift);
router.post('/:jobId/applications/:applicationId/rate-employer', protect, authorize('worker', 'student'), rateEmployerForShift);

module.exports = router;
