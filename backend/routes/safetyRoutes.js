const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const User = require('../models/User');
const Application = require('../models/Application');
const UrgentShift = require('../models/UrgentShift');
const EmployerSafetyReview = require('../models/EmployerSafetyReview');
const SafetyReport = require('../models/SafetyReport');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const { recomputeEmployerSafetyStats } = require('../utils/safetyHelpers');

const VALID_REPORT_REASONS = new Set([
  'harassment',
  'unsafe_location',
  'wage_theft',
  'fake_listing',
  'other',
]);

// =============================================================================
// @desc    Worker/Student submits Two-Way Employer Safety Rating
// @route   POST /api/safety/employer-review
// @access  Private — Worker or Student (must have accepted/completed job or claimed shift)
// =============================================================================
router.post(
  '/employer-review',
  protect,
  authorize('worker', 'student'),
  async (req, res) => {
    try {
      const {
        employerId,
        jobId = null,
        shiftId = null,
        rating,
        safeEnvironment = true,
        respectfulBehavior = true,
        onTimePayment = true,
        comment = '',
      } = req.body;

      if (!employerId || !mongoose.Types.ObjectId.isValid(employerId)) {
        return res.status(400).json({ success: false, message: 'Valid employerId is required.' });
      }

      const numRating = Number(rating);
      if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
        return res.status(400).json({
          success: false,
          message: 'Safety rating must be an integer from 1 to 5.',
        });
      }

      const cleanJobId = jobId && mongoose.Types.ObjectId.isValid(jobId) ? jobId : null;
      const cleanShiftId = shiftId && mongoose.Types.ObjectId.isValid(shiftId) ? shiftId : null;

      // Verify confirmed engagement with this employer
      let confirmed = false;
      if (cleanShiftId) {
        const claimedShift = await UrgentShift.exists({
          _id: cleanShiftId,
          employerId,
          acceptedBy: req.user._id,
          status: { $in: ['accepted', 'completed'] },
        });
        confirmed = Boolean(claimedShift);
      } else {
        const appQuery = {
          worker: req.user._id,
          employer: employerId,
          status: { $in: ['accepted', 'completed'] },
        };
        if (cleanJobId) appQuery.job = cleanJobId;
        const acceptedApp = await Application.exists(appQuery);
        if (acceptedApp) {
          confirmed = true;
        } else if (!cleanJobId) {
          const claimedAny = await UrgentShift.exists({
            employerId,
            acceptedBy: req.user._id,
            status: { $in: ['accepted', 'completed'] },
          });
          confirmed = Boolean(claimedAny);
        }
      }

      if (!confirmed) {
        return res.status(403).json({
          success: false,
          message: 'You can only rate employers after an accepted job or claimed shift.',
        });
      }

      const review = await EmployerSafetyReview.create({
        employerId,
        reviewerId: req.user._id,
        jobId: cleanJobId,
        shiftId: cleanShiftId,
        rating: numRating,
        safeEnvironment: Boolean(safeEnvironment),
        respectfulBehavior: Boolean(respectfulBehavior),
        onTimePayment: Boolean(onTimePayment),
        comment: typeof comment === 'string' ? comment.trim().slice(0, 300) : '',
      });

      const stats = await recomputeEmployerSafetyStats(employerId);

      res.status(201).json({
        success: true,
        message: 'Employer safety rating submitted. Thank you for keeping JobMatch safe!',
        data: review,
        stats,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'You have already submitted a safety review for this shift.',
        });
      }
      console.error('POST /api/safety/employer-review error:', error);
      res.status(500).json({ success: false, message: 'Server error submitting safety review.' });
    }
  }
);

// =============================================================================
// @desc    Get aggregated Employer Safety Stats & recent anonymized reviews
// @route   GET /api/safety/employer/:employerId
// @access  Private
// =============================================================================
router.get('/employer/:employerId', protect, async (req, res) => {
  try {
    const { employerId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(employerId)) {
      return res.status(400).json({ success: false, message: 'Invalid employer ID.' });
    }

    const employer = await User.findById(employerId)
      .select('employerSafetyStats role')
      .lean();
    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer not found.' });
    }

    const reviews = await EmployerSafetyReview.find({ employerId })
      .sort({ createdAt: -1 })
      .limit(12)
      .select('rating safeEnvironment respectfulBehavior onTimePayment comment createdAt')
      .lean();

    res.status(200).json({
      success: true,
      stats: employer.employerSafetyStats || {
        avgRating: 0,
        reviewCount: 0,
        safeEnvironmentPct: 0,
        respectfulPct: 0,
        onTimePaymentPct: 0,
      },
      reviews,
    });
  } catch (error) {
    console.error('GET /api/safety/employer error:', error);
    res.status(500).json({ success: false, message: 'Server error loading safety stats.' });
  }
});

// =============================================================================
// @desc    File a protected Unsafe-Employer / Harassment Safety Report
// @route   POST /api/safety/report
// @access  Private
// =============================================================================
router.post('/report', protect, async (req, res) => {
  try {
    const {
      reportedUserId,
      jobId = null,
      shiftId = null,
      reason,
      details = '',
      blockUser = true,
    } = req.body;

    if (!reportedUserId || !mongoose.Types.ObjectId.isValid(reportedUserId)) {
      return res.status(400).json({ success: false, message: 'Valid reportedUserId is required.' });
    }
    if (String(reportedUserId) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot report yourself.' });
    }
    if (!reason || !VALID_REPORT_REASONS.has(reason)) {
      return res.status(400).json({ success: false, message: 'Valid report reason is required.' });
    }

    const target = await User.findById(reportedUserId).select('role name').lean();
    if (!target) {
      return res.status(404).json({ success: false, message: 'Reported user not found.' });
    }
    if (target.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Cannot file report against admin.' });
    }

    const shouldBlock = blockUser !== false;
    const report = await SafetyReport.create({
      reporterId: req.user._id,
      reportedUserId,
      jobId: jobId && mongoose.Types.ObjectId.isValid(jobId) ? jobId : null,
      shiftId: shiftId && mongoose.Types.ObjectId.isValid(shiftId) ? shiftId : null,
      reason,
      details: typeof details === 'string' ? details.trim().slice(0, 500) : '',
      blockUser: shouldBlock,
      status: 'open',
    });

    if (shouldBlock) {
      await User.updateOne(
        { _id: req.user._id },
        { $addToSet: { blockedUsers: reportedUserId } }
      );
    }

    // Immediately notify active Admins
    const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
    const io = req.app.get('io');
    const reporterLabel = req.user.name || 'A member';
    await Promise.all(
      admins.map((admin) =>
        createAndEmitNotification({
          io,
          recipientId: admin._id,
          senderUser: req.user,
          type: 'safety_report',
          message: `Safety report (${reason.replace('_', ' ')}) filed by ${reporterLabel}`.slice(0, 300),
          referenceId: report._id,
        }).catch(() => null)
      )
    );

    res.status(201).json({
      success: true,
      message: shouldBlock
        ? 'Safety report submitted to Admins and user blocked from messaging you.'
        : 'Safety report submitted to Admins.',
      data: report,
      blockedUserId: shouldBlock ? String(reportedUserId) : null,
    });
  } catch (error) {
    console.error('POST /api/safety/report error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting safety report.' });
  }
});

// =============================================================================
// @desc    Admin lists safety reports
// @route   GET /api/safety/reports
// @access  Private — Admin only
// =============================================================================
router.get('/reports', protect, authorize('admin'), async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && ['open', 'reviewed', 'resolved'].includes(status)) {
      filter.status = status;
    }

    const reports = await SafetyReport.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('reporterId', 'name role phone city')
      .populate('reportedUserId', 'name role phone city employerProfile.companyName')
      .populate('jobId', 'title requiredSkill city')
      .populate('shiftId', 'title tradeCategory city')
      .lean();

    res.status(200).json({
      success: true,
      count: reports.length,
      data: reports,
    });
  } catch (error) {
    console.error('GET /api/safety/reports error:', error);
    res.status(500).json({ success: false, message: 'Server error loading safety reports.' });
  }
});

// =============================================================================
// @desc    Admin updates safety report status / resolution note
// @route   PATCH /api/safety/reports/:id
// @access  Private — Admin only
// =============================================================================
router.patch('/reports/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID.' });
    }

    const { status, resolutionNote } = req.body;
    if (!status || !['open', 'reviewed', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Valid status is required.' });
    }

    const report = await SafetyReport.findById(id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Safety report not found.' });
    }

    report.status = status;
    if (typeof resolutionNote === 'string') {
      report.resolutionNote = resolutionNote.trim().slice(0, 300);
    }
    await report.save();

    res.status(200).json({
      success: true,
      message: `Report marked as ${status}.`,
      data: report,
    });
  } catch (error) {
    console.error('PATCH /api/safety/reports error:', error);
    res.status(500).json({ success: false, message: 'Server error updating safety report.' });
  }
});

module.exports = router;
