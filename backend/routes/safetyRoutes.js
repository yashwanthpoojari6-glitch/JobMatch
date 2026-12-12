const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const User = require('../models/User');
const Application = require('../models/Application');
const JobPost = require('../models/JobPost');
const UrgentShift = require('../models/UrgentShift');
const EmployerSafetyReview = require('../models/EmployerSafetyReview');
const SafetyReport = require('../models/SafetyReport');
const ShiftSafetySession = require('../models/ShiftSafetySession');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const { recomputeEmployerSafetyStats } = require('../utils/safetyHelpers');
const { awardLoyaltyPoints } = require('../utils/loyaltyHelpers');
const {
  ensureHandshakePins,
  generateFourDigitPin,
  serializeShiftHandshake,
  MAX_PIN_ATTEMPTS,
} = require('../utils/handshakeHelpers');
const { ensureApplicationCertificate } = require('../utils/certificateHelpers');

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

      if (onTimePayment) {
        const empDoc = await User.findById(employerId).select('unpaidDisputeStrikes').lean();
        if (empDoc && Number(empDoc.unpaidDisputeStrikes || 0) === 0) {
          await awardLoyaltyPoints({
            userId: employerId,
            points: 20,
            reason: 'On-time payment & zero-dispute streak bonus',
            eventKey: `employer_ontime:${review._id}`,
          });
        }
      }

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

    if (employer.role === 'admin') {
      return res.status(200).json({
        success: true,
        stats: {
          avgRating: 0,
          reviewCount: 0,
          safeEnvironmentPct: 0,
          respectfulPct: 0,
          onTimePaymentPct: 0,
        },
        reviews: [],
      });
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
      blocked: shouldBlock,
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

// =============================================================================
// Helper — Verify worker/student has a confirmed job application or claimed shift
// =============================================================================
async function resolveConfirmedEngagement(userId, applicationId, shiftId) {
  if (applicationId && mongoose.Types.ObjectId.isValid(applicationId)) {
    const app = await Application.findOne({
      _id: applicationId,
      worker: userId,
      status: { $in: ['accepted', 'completed'] },
    })
      .populate('job', 'title requiredSkill city pincode exactAddress')
      .populate('employer', 'name role employerProfile.companyName')
      .lean();
    if (!app || !app.job) return null;
    const emp = app.employer || {};
    const locality = [app.job.city, app.job.pincode].filter(Boolean).join(', ');
    const locationSnapshot = [locality, app.job.exactAddress].filter(Boolean).join(' — ');
    return {
      employerId: emp._id || app.employer,
      employerName:
        emp.role === 'admin'
          ? 'Admin'
          : emp.employerProfile?.companyName || emp.name || 'Employer',
      jobTitle: app.job.title || app.job.requiredSkill || 'Shift',
      locationSnapshot: locationSnapshot.slice(0, 400),
      applicationId: app._id,
      shiftId: null,
    };
  }

  if (shiftId && mongoose.Types.ObjectId.isValid(shiftId)) {
    const shift = await UrgentShift.findOne({
      _id: shiftId,
      acceptedBy: userId,
      status: { $in: ['accepted', 'completed'] },
    })
      .populate('employerId', 'name role employerProfile.companyName')
      .lean();
    if (!shift) return null;
    const emp = shift.employerId || {};
    const locality = [shift.city, shift.pincode].filter(Boolean).join(', ');
    const locationSnapshot = [locality, shift.exactAddress].filter(Boolean).join(' — ');
    return {
      employerId: emp._id || shift.employerId,
      employerName:
        emp.role === 'admin'
          ? 'Admin'
          : emp.employerProfile?.companyName || emp.name || 'Employer',
      jobTitle: shift.title || shift.tradeCategory || 'Urgent Shift',
      locationSnapshot: locationSnapshot.slice(0, 400),
      applicationId: null,
      shiftId: shift._id,
    };
  }

  return null;
}

// =============================================================================
// @desc    Worker/Student fetches their active/recent safety sessions
// @route   GET /api/safety/my-sessions
// @access  Private — Worker or Student
// =============================================================================
router.get(
  '/my-sessions',
  protect,
  authorize('worker', 'student'),
  async (req, res) => {
    try {
      const sessions = await ShiftSafetySession.find({ workerId: req.user._id })
        .sort({ updatedAt: -1 })
        .limit(60)
        .lean();

      const byApplicationId = {};
      const byShiftId = {};
      for (const s of sessions) {
        if (s.applicationId) {
          const key = String(s.applicationId);
          if (!byApplicationId[key]) byApplicationId[key] = s;
        }
        if (s.shiftId) {
          const key = String(s.shiftId);
          if (!byShiftId[key]) byShiftId[key] = s;
        }
      }

      res.status(200).json({
        success: true,
        data: sessions,
        byApplicationId,
        byShiftId,
      });
    } catch (error) {
      console.error('GET /api/safety/my-sessions error:', error);
      res.status(500).json({ success: false, message: 'Server error loading safety sessions.' });
    }
  }
);

async function loadOwnedConfirmedRecord(userId, applicationId, shiftId, io = null) {
  if (applicationId && mongoose.Types.ObjectId.isValid(applicationId)) {
    const app = await Application.findOne({
      _id: applicationId,
      worker: userId,
      status: { $in: ['accepted', 'completed'] },
    }).populate('job', 'title requiredSkill city pincode exactAddress');
    if (!app || !app.job) return null;

    const ensured = ensureHandshakePins(app.shiftHandshake);
    if (ensured.changed) {
      app.shiftHandshake = ensured.handshake;
      app.markModified('shiftHandshake');
      await app.save();
      if (io && app.employer) {
        io.to(`user:${String(app.employer)}`).emit('shift_handshake_updated', {
          type: 'pins_ready',
          applicationId: String(app._id),
          shiftId: null,
          jobTitle: app.job.title || app.job.requiredSkill || 'Shift',
          handshake: serializeShiftHandshake(app.shiftHandshake, 'employer', app.status),
        });
      }
    }

    const locality = [app.job.city, app.job.pincode].filter(Boolean).join(', ');
    const locationSnapshot = [locality, app.job.exactAddress].filter(Boolean).join(' — ');
    return {
      doc: app,
      kind: 'application',
      employerId: app.employer,
      jobTitle: app.job.title || app.job.requiredSkill || 'Shift',
      locationSnapshot: locationSnapshot.slice(0, 400),
      applicationId: app._id,
      shiftId: null,
    };
  }

  if (shiftId && mongoose.Types.ObjectId.isValid(shiftId)) {
    const shift = await UrgentShift.findOne({
      _id: shiftId,
      acceptedBy: userId,
      status: { $in: ['accepted', 'completed'] },
    });
    if (!shift) return null;

    const ensured = ensureHandshakePins(shift.shiftHandshake);
    if (ensured.changed) {
      shift.shiftHandshake = ensured.handshake;
      shift.markModified('shiftHandshake');
      await shift.save();
      if (io && shift.employerId) {
        io.to(`user:${String(shift.employerId)}`).emit('shift_handshake_updated', {
          type: 'pins_ready',
          applicationId: null,
          shiftId: String(shift._id),
          jobTitle: shift.title || shift.tradeCategory || 'Urgent Shift',
          handshake: serializeShiftHandshake(shift.shiftHandshake, 'employer', shift.status),
        });
      }
    }

    const locality = [shift.city, shift.pincode].filter(Boolean).join(', ');
    const locationSnapshot = [locality, shift.exactAddress].filter(Boolean).join(' — ');
    return {
      doc: shift,
      kind: 'shift',
      employerId: shift.employerId,
      jobTitle: shift.title || shift.tradeCategory || 'Urgent Shift',
      locationSnapshot: locationSnapshot.slice(0, 400),
      applicationId: null,
      shiftId: shift._id,
    };
  }

  return null;
}

// =============================================================================
// @desc    Worker/Student verifies Start PIN & checks in to active confirmed shift
// @route   POST /api/safety/verify-start-pin  &  POST /api/safety/check-in
// @access  Private — Worker or Student
// =============================================================================
async function handleStartPinCheckIn(req, res) {
  try {
    const { applicationId = null, shiftId = null, pin = '' } = req.body;
    const cleanPin = String(pin || '').trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PIN_FORMAT',
        message: 'Please enter the 4-digit Start PIN shared by your employer.',
      });
    }

    const io = req.app.get('io');
    const record = await loadOwnedConfirmedRecord(
      req.user._id,
      applicationId,
      shiftId,
      io
    );
    if (!record) {
      return res.status(403).json({
        success: false,
        message: 'Check-in requires an accepted job application or claimed urgent shift.',
      });
    }

    const { doc } = record;
    const existingQuery = {
      workerId: req.user._id,
      status: { $in: ['checked_in', 'sos_active'] },
    };
    if (record.applicationId) existingQuery.applicationId = record.applicationId;
    else if (record.shiftId) existingQuery.shiftId = record.shiftId;

    const existing = await ShiftSafetySession.findOne(existingQuery);
    if (existing && doc.shiftHandshake?.startPinVerifiedAt) {
      return res.status(200).json({
        success: true,
        message: 'Shift safety check-in already active.',
        data: existing,
        handshake: serializeShiftHandshake(doc.shiftHandshake, 'worker', doc.status),
      });
    }

    if (cleanPin !== String(doc.shiftHandshake?.startPin || '')) {
      const nextAttempts = Number(doc.shiftHandshake?.failedPinAttempts || 0) + 1;
      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        doc.shiftHandshake.startPin = generateFourDigitPin(doc.shiftHandshake.endPin);
        doc.shiftHandshake.failedPinAttempts = 0;
        doc.markModified('shiftHandshake');
        await doc.save();

        if (io && record.employerId) {
          io.to(`user:${String(record.employerId)}`).emit('shift_handshake_updated', {
            type: 'pin_regenerated',
            phase: 'start',
            pinRegenerated: true,
            applicationId: record.applicationId ? String(record.applicationId) : null,
            shiftId: record.shiftId ? String(record.shiftId) : null,
            jobTitle: record.jobTitle,
            workerName: req.user.name || 'Worker',
            handshake: serializeShiftHandshake(doc.shiftHandshake, 'employer', doc.status),
          });
        }

        return res.status(400).json({
          success: false,
          code: 'PIN_REGENERATED',
          attemptsRemaining: 0,
          message:
            'Too many wrong attempts. A fresh Start PIN has been sent to your employer — please ask them for the new 4-digit code.',
        });
      }

      doc.shiftHandshake.failedPinAttempts = nextAttempts;
      doc.markModified('shiftHandshake');
      await doc.save();

      return res.status(400).json({
        success: false,
        code: 'WRONG_PIN',
        attemptsRemaining: MAX_PIN_ATTEMPTS - nextAttempts,
        message: 'Incorrect Start PIN. Please check the 4-digit PIN with your employer.',
      });
    }

    const now = new Date();
    doc.shiftHandshake.startPinVerifiedAt = now;
    doc.shiftHandshake.failedPinAttempts = 0;
    doc.markModified('shiftHandshake');
    await doc.save();

    let session = existing;
    if (!session) {
      session = await ShiftSafetySession.create({
        workerId: req.user._id,
        employerId: record.employerId,
        applicationId: record.applicationId,
        shiftId: record.shiftId,
        jobTitle: record.jobTitle,
        locationSnapshot: record.locationSnapshot,
        status: 'checked_in',
        checkedInAt: now,
      });
    } else if (!session.checkedInAt) {
      session.checkedInAt = now;
      await session.save();
    }

    if (io && record.employerId) {
      io.to(`user:${String(record.employerId)}`).emit('shift_handshake_updated', {
        type: 'checked_in',
        applicationId: record.applicationId ? String(record.applicationId) : null,
        shiftId: record.shiftId ? String(record.shiftId) : null,
        jobTitle: record.jobTitle,
        workerName: req.user.name || 'Worker',
        checkedInAt: now.toISOString(),
        handshake: serializeShiftHandshake(doc.shiftHandshake, 'employer', doc.status),
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Start PIN verified! Safety timer started.',
      data: session,
      handshake: serializeShiftHandshake(doc.shiftHandshake, 'worker', doc.status),
    });
  } catch (error) {
    console.error('POST /api/safety/verify-start-pin error:', error);
    return res.status(500).json({ success: false, message: 'Server error verifying Start PIN.' });
  }
}

router.post('/check-in', protect, authorize('worker', 'student'), handleStartPinCheckIn);
router.post('/verify-start-pin', protect, authorize('worker', 'student'), handleStartPinCheckIn);

// =============================================================================
// @desc    Worker/Student verifies End PIN & checks out safely after finishing shift
// @route   POST /api/safety/verify-end-pin  &  POST /api/safety/check-out
// @access  Private — Worker or Student
// =============================================================================
async function handleEndPinCheckOut(req, res) {
  try {
    const { sessionId = null, applicationId = null, shiftId = null, pin = '' } = req.body;
    const cleanPin = String(pin || '').trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PIN_FORMAT',
        message: 'Please enter the 4-digit End PIN shared by your employer.',
      });
    }

    let session = null;
    if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
      session = await ShiftSafetySession.findOne({
        _id: sessionId,
        workerId: req.user._id,
      });
    } else if (applicationId && mongoose.Types.ObjectId.isValid(applicationId)) {
      session = await ShiftSafetySession.findOne({
        workerId: req.user._id,
        applicationId,
        status: { $in: ['checked_in', 'sos_active'] },
      }).sort({ createdAt: -1 });
    } else if (shiftId && mongoose.Types.ObjectId.isValid(shiftId)) {
      session = await ShiftSafetySession.findOne({
        workerId: req.user._id,
        shiftId,
        status: { $in: ['checked_in', 'sos_active'] },
      }).sort({ createdAt: -1 });
    }

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Active safety check-in session not found.',
      });
    }

    const io = req.app.get('io');
    const record = await loadOwnedConfirmedRecord(
      req.user._id,
      applicationId || session.applicationId,
      shiftId || session.shiftId,
      io
    );
    if (!record) {
      return res.status(403).json({
        success: false,
        message: 'Confirmed shift record not found.',
      });
    }

    const { doc } = record;
    if (cleanPin !== String(doc.shiftHandshake?.endPin || '')) {
      const nextAttempts = Number(doc.shiftHandshake?.failedPinAttempts || 0) + 1;
      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        doc.shiftHandshake.endPin = generateFourDigitPin(doc.shiftHandshake.startPin);
        doc.shiftHandshake.failedPinAttempts = 0;
        doc.markModified('shiftHandshake');
        await doc.save();

        if (io && record.employerId) {
          io.to(`user:${String(record.employerId)}`).emit('shift_handshake_updated', {
            type: 'pin_regenerated',
            phase: 'end',
            pinRegenerated: true,
            applicationId: record.applicationId ? String(record.applicationId) : null,
            shiftId: record.shiftId ? String(record.shiftId) : null,
            jobTitle: record.jobTitle,
            workerName: req.user.name || 'Worker',
            handshake: serializeShiftHandshake(doc.shiftHandshake, 'employer', doc.status),
          });
        }

        return res.status(400).json({
          success: false,
          code: 'PIN_REGENERATED',
          attemptsRemaining: 0,
          message:
            'Too many wrong attempts. A fresh End PIN has been sent to your employer — please ask them for the new 4-digit code.',
        });
      }

      doc.shiftHandshake.failedPinAttempts = nextAttempts;
      doc.markModified('shiftHandshake');
      await doc.save();

      return res.status(400).json({
        success: false,
        code: 'WRONG_PIN',
        attemptsRemaining: MAX_PIN_ATTEMPTS - nextAttempts,
        message: 'Incorrect End PIN. Please check the 4-digit PIN with your employer.',
      });
    }

    const now = new Date();
    if (!doc.shiftHandshake.startPinVerifiedAt) {
      doc.shiftHandshake.startPinVerifiedAt = session.checkedInAt || now;
    }
    doc.shiftHandshake.endPinVerifiedAt = now;
    doc.shiftHandshake.failedPinAttempts = 0;
    doc.markModified('shiftHandshake');
    if (record.kind === 'application') {
      doc.pipelineStage = 'completed';
      const employerDoc = record.employerId
        ? await User.findById(record.employerId)
            .select('name role employerProfile.companyName')
            .lean()
        : null;
      const certRes = ensureApplicationCertificate(
        doc,
        doc.job,
        employerDoc
      );
      if (certRes.changed) {
        doc.certificate = certRes.certificate;
      }
    }
    await doc.save();

    session.status = 'checked_out_safe';
    session.checkedOutAt = now;
    await session.save();

    await awardLoyaltyPoints({
      userId: req.user._id,
      points: 15,
      reason: 'Safe Check-Out completed on active shift',
      eventKey: `safe_checkout:${session._id}`,
    });

    if (io && record.employerId) {
      io.to(`user:${String(record.employerId)}`).emit('shift_handshake_updated', {
        type: 'checked_out',
        applicationId: record.applicationId ? String(record.applicationId) : null,
        shiftId: record.shiftId ? String(record.shiftId) : null,
        jobTitle: record.jobTitle,
        workerName: req.user.name || 'Worker',
        checkedOutAt: now.toISOString(),
        handshake: serializeShiftHandshake(doc.shiftHandshake, 'employer', doc.status),
      });
    }

    return res.status(200).json({
      success: true,
      message: 'End PIN verified! Checked out safely.',
      data: session,
      handshake: serializeShiftHandshake(doc.shiftHandshake, 'worker', doc.status),
    });
  } catch (error) {
    console.error('POST /api/safety/verify-end-pin error:', error);
    return res.status(500).json({ success: false, message: 'Server error verifying End PIN.' });
  }
}

router.post('/check-out', protect, authorize('worker', 'student'), handleEndPinCheckOut);
router.post('/verify-end-pin', protect, authorize('worker', 'student'), handleEndPinCheckOut);

// =============================================================================
// @desc    Worker/Student triggers 1-Tap Emergency SOS Alert
// @route   POST /api/safety/sos
// @access  Private — Worker or Student
// =============================================================================
router.post(
  '/sos',
  protect,
  authorize('worker', 'student'),
  async (req, res) => {
    try {
      const {
        sessionId = null,
        applicationId = null,
        shiftId = null,
        sosCoords = null,
        sosNote = '',
      } = req.body;

      let coordsObj = { lat: null, lng: null };
      if (sosCoords && typeof sosCoords === 'object') {
        const latNum = Number(sosCoords.lat);
        const lngNum = Number(sosCoords.lng);
        if (
          Number.isFinite(latNum) &&
          Number.isFinite(lngNum) &&
          latNum >= -90 &&
          latNum <= 90 &&
          lngNum >= -180 &&
          lngNum <= 180
        ) {
          coordsObj = { lat: latNum, lng: lngNum };
        }
      }

      const cleanNote = typeof sosNote === 'string' ? sosNote.trim().slice(0, 300) : '';
      let session = null;

      if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
        session = await ShiftSafetySession.findOne({
          _id: sessionId,
          workerId: req.user._id,
        });
      }

      const engagement = await resolveConfirmedEngagement(
        req.user._id,
        applicationId || session?.applicationId,
        shiftId || session?.shiftId
      );

      if (!session && !engagement) {
        return res.status(403).json({
          success: false,
          message: 'Confirmed shift or job is required to link an SOS alert.',
        });
      }

      if (!session) {
        const lookup = { workerId: req.user._id };
        if (engagement.applicationId) lookup.applicationId = engagement.applicationId;
        else if (engagement.shiftId) lookup.shiftId = engagement.shiftId;
        session = await ShiftSafetySession.findOne({
          ...lookup,
          status: { $in: ['checked_in', 'sos_active'] },
        }).sort({ createdAt: -1 });
      }

      const now = new Date();
      if (session) {
        session.status = 'sos_active';
        session.sosTriggeredAt = now;
        session.sosCoords = coordsObj;
        session.sosNote = cleanNote;
        if (engagement?.locationSnapshot && !session.locationSnapshot) {
          session.locationSnapshot = engagement.locationSnapshot;
        }
        await session.save();
      } else {
        session = await ShiftSafetySession.create({
          workerId: req.user._id,
          employerId: engagement.employerId,
          applicationId: engagement.applicationId,
          shiftId: engagement.shiftId,
          jobTitle: engagement.jobTitle,
          locationSnapshot: engagement.locationSnapshot,
          status: 'sos_active',
          checkedInAt: now,
          sosTriggeredAt: now,
          sosCoords: coordsObj,
          sosNote: cleanNote,
        });
      }

      const [workerUser, employerUser, admins] = await Promise.all([
        User.findById(req.user._id)
          .select('name phone role city emergencyContact')
          .lean(),
        User.findById(session.employerId)
          .select('name phone role employerProfile.companyName')
          .lean(),
        User.find({ role: 'admin', status: 'active' }).select('_id').lean(),
      ]);

      const empName =
        employerUser?.role === 'admin'
          ? 'Admin'
          : employerUser?.employerProfile?.companyName ||
            employerUser?.name ||
            engagement?.employerName ||
            'Employer';

      const io = req.app.get('io');
      const workerName = workerUser?.name || req.user.name || 'Worker';
      const notifMsg = `EMERGENCY SOS: ${workerName} triggered SOS on "${session.jobTitle || 'Shift'}"`.slice(0, 300);

      const adminPayload = {
        _id: String(session._id),
        status: session.status,
        jobTitle: session.jobTitle,
        locationSnapshot: session.locationSnapshot,
        sosTriggeredAt: session.sosTriggeredAt,
        sosCoords: session.sosCoords,
        sosNote: session.sosNote,
        workerId: workerUser || {
          _id: req.user._id,
          name: workerName,
          phone: req.user.phone || '',
          emergencyContact: req.user.emergencyContact || null,
        },
        employerId:
          employerUser?.role === 'admin'
            ? { _id: employerUser._id, name: 'Admin', role: 'admin' }
            : employerUser || { _id: session.employerId, name: empName },
      };

      await Promise.all(
        admins.map(async (admin) => {
          await createAndEmitNotification({
            io,
            recipientId: admin._id,
            senderUser: req.user,
            type: 'sos_alert',
            message: notifMsg,
            referenceId: String(session._id),
          }).catch(() => null);

          if (io) {
            io.to(`user:${String(admin._id)}`).emit('admin_sos_alert', adminPayload);
          }
        })
      );

      res.status(200).json({
        success: true,
        message: 'SOS alert sent! JobMatch safety team has been notified.',
        data: session,
      });
    } catch (error) {
      console.error('POST /api/safety/sos error:', error);
      res.status(500).json({ success: false, message: 'Server error triggering SOS alert.' });
    }
  }
);

// =============================================================================
// @desc    Admin lists active & resolved SOS emergency alerts
// @route   GET /api/safety/sos-alerts
// @access  Private — Admin only
// =============================================================================
router.get('/sos-alerts', protect, authorize('admin'), async (req, res) => {
  try {
    const sessions = await ShiftSafetySession.find({
      status: { $in: ['sos_active', 'sos_resolved'] },
    })
      .sort({ sosTriggeredAt: -1, createdAt: -1 })
      .limit(100)
      .populate('workerId', 'name phone role city emergencyContact')
      .populate('employerId', 'name phone role employerProfile.companyName')
      .lean();

    sessions.sort((a, b) => {
      if (a.status === 'sos_active' && b.status !== 'sos_active') return -1;
      if (a.status !== 'sos_active' && b.status === 'sos_active') return 1;
      const tA = new Date(a.sosTriggeredAt || a.createdAt).getTime();
      const tB = new Date(b.sosTriggeredAt || b.createdAt).getTime();
      return tB - tA;
    });

    const appIds = Array.from(
      new Set(sessions.map((s) => s.applicationId && String(s.applicationId)).filter(Boolean))
    );
    const shiftIds = Array.from(
      new Set(sessions.map((s) => s.shiftId && String(s.shiftId)).filter(Boolean))
    );
    const [appDocs, shiftDocs] = await Promise.all([
      appIds.length ? Application.find({ _id: { $in: appIds } }).select('shiftHandshake').lean() : [],
      shiftIds.length ? UrgentShift.find({ _id: { $in: shiftIds } }).select('shiftHandshake').lean() : [],
    ]);
    const appHsMap = new Map(appDocs.map((a) => [String(a._id), a.shiftHandshake]));
    const shiftHsMap = new Map(shiftDocs.map((sh) => [String(sh._id), sh.shiftHandshake]));

    const sanitized = sessions.map((s) => {
      const hs = s.applicationId
        ? appHsMap.get(String(s.applicationId))
        : s.shiftId
          ? shiftHsMap.get(String(s.shiftId))
          : null;
      return {
        ...s,
        attendanceProof: hs ? serializeShiftHandshake(hs, 'admin') : null,
        employerId:
          s.employerId?.role === 'admin'
            ? { _id: s.employerId._id, name: 'Admin', role: 'admin' }
            : s.employerId,
      };
    });

    res.status(200).json({
      success: true,
      count: sanitized.length,
      activeCount: sanitized.filter((s) => s.status === 'sos_active').length,
      data: sanitized,
    });
  } catch (error) {
    console.error('GET /api/safety/sos-alerts error:', error);
    res.status(500).json({ success: false, message: 'Server error loading SOS alerts.' });
  }
});

// =============================================================================
// @desc    Admin marks an SOS alert as resolved
// @route   PATCH /api/safety/sos-alerts/:id/resolve
// @access  Private — Admin only
// =============================================================================
router.patch(
  '/sos-alerts/:id/resolve',
  protect,
  authorize('admin'),
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ success: false, message: 'Invalid SOS alert ID.' });
      }

      const session = await ShiftSafetySession.findById(id);
      if (!session) {
        return res.status(404).json({ success: false, message: 'SOS alert not found.' });
      }

      session.status = 'sos_resolved';
      session.resolvedBy = req.user._id;
      session.resolvedAt = new Date();
      if (typeof req.body?.resolutionNote === 'string') {
        session.resolutionNote = req.body.resolutionNote.trim().slice(0, 300);
      }
      await session.save();

      res.status(200).json({
        success: true,
        message: 'SOS alert marked as resolved.',
        data: session,
      });
    } catch (error) {
      console.error('PATCH /api/safety/sos-alerts/:id/resolve error:', error);
      res.status(500).json({ success: false, message: 'Server error resolving SOS alert.' });
    }
  }
);

const VALID_CANCEL_REASONS = new Set([
  'unsafe_location',
  'uncomfortable_behavior',
  'misleading_job',
  'harassment',
  'other',
]);

// =============================================================================
// @desc    Zero-Penalty Safety Cancel for an accepted job or claimed Urgent Shift
// @route   POST /api/safety/cancel-shift
// @access  Private — Worker or Student (owner of accepted application or claimed shift)
// =============================================================================
router.post(
  '/cancel-shift',
  protect,
  authorize('worker', 'student'),
  async (req, res) => {
    try {
      const {
        applicationId = null,
        shiftId = null,
        reason,
        details = '',
        blockEmployer = true,
      } = req.body;

      if (!reason || !VALID_CANCEL_REASONS.has(reason)) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid safety cancellation reason.',
        });
      }

      const hasValidAppId = Boolean(applicationId && mongoose.Types.ObjectId.isValid(applicationId));
      const hasValidShiftId = Boolean(shiftId && mongoose.Types.ObjectId.isValid(shiftId));
      if (!hasValidAppId && !hasValidShiftId) {
        return res.status(400).json({
          success: false,
          message: 'Valid applicationId or shiftId is required.',
        });
      }

      const cleanDetails = typeof details === 'string' ? details.trim().slice(0, 400) : '';
      const shouldBlock = blockEmployer !== false;
      const now = new Date();

      let employerId = null;
      let jobId = null;
      let resolvedShiftId = null;
      let jobTitle = 'Shift';

      if (hasValidAppId) {
        const app = await Application.findOne({
          _id: applicationId,
          worker: req.user._id,
        }).populate('job', 'title requiredSkill hiredCount status workersNeeded');

        if (!app) {
          return res.status(404).json({ success: false, message: 'Application not found.' });
        }
        if (app.status === 'cancelled_safety') {
          return res.status(200).json({
            success: true,
            message: 'Shift already cancelled safely with zero penalty.',
            data: app,
          });
        }
        if (app.status !== 'accepted') {
          return res.status(400).json({
            success: false,
            message: 'Only accepted shifts can be safety-cancelled.',
          });
        }

        employerId = app.employer;
        jobId = app.job?._id || app.job;
        jobTitle = app.job?.title || app.job?.requiredSkill || 'Shift';

        app.status = 'cancelled_safety';
        app.safetyCancelled = true;
        app.safetyCancelReason = reason;
        app.safetyCancelledAt = now;
        await app.save();

        // Safely release spot on JobPost without deducting any score from the worker
        if (jobId) {
          await JobPost.updateOne(
            { _id: jobId, hiredCount: { $gt: 0 } },
            { $inc: { hiredCount: -1 } }
          ).catch(() => null);
        }

        // Close any active check-in session for this application
        await ShiftSafetySession.updateMany(
          {
            workerId: req.user._id,
            applicationId: app._id,
            status: 'checked_in',
          },
          { $set: { status: 'checked_out_safe', checkedOutAt: now } }
        );
      } else {
        const shift = await UrgentShift.findOne({
          _id: shiftId,
          acceptedBy: req.user._id,
        });

        if (!shift) {
          return res.status(404).json({ success: false, message: 'Claimed urgent shift not found.' });
        }
        if (shift.status !== 'accepted') {
          return res.status(400).json({
            success: false,
            message: 'Only accepted urgent shifts can be safety-cancelled.',
          });
        }

        employerId = shift.employerId;
        resolvedShiftId = shift._id;
        jobTitle = shift.title || shift.tradeCategory || 'Urgent Shift';

        shift.acceptedBy = null;
        shift.status = 'cancelled';
        shift.safetyFlagged = true;
        if (!Array.isArray(shift.safetyCancelledBy)) shift.safetyCancelledBy = [];
        if (!shift.safetyCancelledBy.some((id) => String(id) === String(req.user._id))) {
          shift.safetyCancelledBy.push(req.user._id);
        }
        await shift.save();

        // Close any active check-in session for this urgent shift
        await ShiftSafetySession.updateMany(
          {
            workerId: req.user._id,
            shiftId: shift._id,
            status: 'checked_in',
          },
          { $set: { status: 'checked_out_safe', checkedOutAt: now } }
        );
      }

      const reportDetails = `[Safety Cancel]${cleanDetails ? ` ${cleanDetails}` : ''}`.slice(0, 500);
      const report = await SafetyReport.create({
        reporterId: req.user._id,
        reportedUserId: employerId,
        jobId: jobId || null,
        shiftId: resolvedShiftId || null,
        reason,
        isSafetyCancel: true,
        details: reportDetails,
        blockUser: shouldBlock,
        status: 'open',
      });

      if (shouldBlock && employerId) {
        await User.updateOne(
          { _id: req.user._id },
          { $addToSet: { blockedUsers: employerId } }
        );
      }

      const io = req.app.get('io');

      // Neutral non-revealing notification to employer (never leak safety accusations)
      if (employerId) {
        await createAndEmitNotification({
          io,
          recipientId: employerId,
          senderUser: req.user,
          type: 'shift_cancelled',
          message: `A worker cancelled their shift for "${jobTitle}".`.slice(0, 300),
          referenceId: String(hasValidAppId ? applicationId : resolvedShiftId),
        }).catch(() => null);
      }

      // High-priority report notification to all active Admins
      const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
      const reporterLabel = req.user.name || 'A member';
      const adminMsg = `[Safety Cancel] (${reason.replace(/_/g, ' ')}) by ${reporterLabel} on "${jobTitle}"`.slice(0, 300);
      await Promise.all(
        admins.map((admin) =>
          createAndEmitNotification({
            io,
            recipientId: admin._id,
            senderUser: req.user,
            type: 'safety_report',
            message: adminMsg,
            referenceId: String(report._id),
          }).catch(() => null)
        )
      );

      res.status(200).json({
        success: true,
        message: 'Shift cancelled safely with zero penalty. Your Reliability Score is 100% protected.',
        reportId: report._id,
        blockedUserId: shouldBlock && employerId ? String(employerId) : null,
      });
    } catch (error) {
      console.error('POST /api/safety/cancel-shift error:', error);
      res.status(500).json({ success: false, message: 'Server error performing safety cancel.' });
    }
  }
);

module.exports = router;
