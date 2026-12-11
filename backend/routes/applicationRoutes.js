const express = require('express');
const router = express.Router();
const {
  applyForJob,
  getEmployerApplications,
  getWorkerApplications,
  updateApplicationStatus,
  updateApplicantOffer,
  decideApplicationOffer,
  updateApplicationPipeline,
  getApplicationCertificate,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { handleApplicationUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');

// POST  /api/applications              — Worker/Student applies for a job (optional voice note or PDF resume)
router.post('/', protect, authorize('worker', 'student'), uploadLimiter, handleApplicationUpload, applyForJob);

// GET   /api/applications/my           — Worker/Student views their own applications & completed shifts
router.get('/my', protect, authorize('worker', 'student'), getWorkerApplications);

// GET   /api/applications/employer     — Employer views received applications
router.get('/employer', protect, authorize('employer'), getEmployerApplications);

// PATCH /api/applications/:id/status   — Employer accepts or rejects an application
router.patch('/:id/status', protect, authorize('employer'), updateApplicationStatus);

// PATCH /api/applications/:id/offer          — Applicant updates offer or accepts/declines employer counter
router.patch('/:id/offer', protect, authorize('worker', 'student'), updateApplicantOffer);

// PATCH /api/applications/:id/offer-decision — Employer accepts, counters, or declines an offer
router.patch('/:id/offer-decision', protect, authorize('employer'), decideApplicationOffer);

// PATCH /api/applications/:id/pipeline       — Employer updates hiring pipeline stage / interview
router.patch('/:id/pipeline', protect, authorize('employer'), updateApplicationPipeline);

// GET   /api/applications/:id/certificate    — View completion certificate metadata
router.get('/:id/certificate', protect, getApplicationCertificate);

module.exports = router;

