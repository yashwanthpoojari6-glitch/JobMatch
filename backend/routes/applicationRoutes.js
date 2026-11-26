const express = require('express');
const router = express.Router();
const {
  applyForJob,
  getEmployerApplications,
  getWorkerApplications,
  updateApplicationStatus,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');

// POST  /api/applications              — Worker applies for a job
router.post('/', protect, authorize('worker', 'student'), applyForJob);

// GET   /api/applications/my           — Worker/Student views their own applications & completed shifts
router.get('/my', protect, authorize('worker', 'student'), getWorkerApplications);

// GET   /api/applications/employer     — Employer views received applications
router.get('/employer', protect, authorize('employer'), getEmployerApplications);

// PATCH /api/applications/:id/status   — Employer accepts or rejects an application
router.patch('/:id/status', protect, authorize('employer'), updateApplicationStatus);

module.exports = router;

