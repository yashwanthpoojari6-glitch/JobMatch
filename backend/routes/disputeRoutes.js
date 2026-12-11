const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { handleDocumentOrImageUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const { uploadBufferToCloudinary } = require('../utils/cloudinary');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const PaymentDispute = require('../models/PaymentDispute');
const Application = require('../models/Application');
const UrgentShift = require('../models/UrgentShift');
const User = require('../models/User');
const { serializeShiftHandshake } = require('../utils/handshakeHelpers');

async function attachAttendanceProof(disputes) {
  const list = Array.isArray(disputes) ? disputes : [];
  const appIds = Array.from(
    new Set(list.map((d) => d.applicationId && String(d.applicationId)).filter(Boolean))
  );
  const shiftIds = Array.from(
    new Set(list.map((d) => d.shiftId && String(d.shiftId)).filter(Boolean))
  );
  if (appIds.length === 0 && shiftIds.length === 0) return list;

  const [apps, shifts] = await Promise.all([
    appIds.length ? Application.find({ _id: { $in: appIds } }).select('shiftHandshake').lean() : [],
    shiftIds.length ? UrgentShift.find({ _id: { $in: shiftIds } }).select('shiftHandshake').lean() : [],
  ]);

  const appMap = new Map(apps.map((a) => [String(a._id), a.shiftHandshake]));
  const shiftMap = new Map(shifts.map((s) => [String(s._id), s.shiftHandshake]));

  return list.map((d) => {
    const hs = d.applicationId
      ? appMap.get(String(d.applicationId))
      : d.shiftId
        ? shiftMap.get(String(d.shiftId))
        : null;
    return {
      ...d,
      attendanceProof: hs ? serializeShiftHandshake(hs, 'admin') : null,
    };
  });
}

const VALID_METHODS = ['upi', 'bank_transfer', 'cash', 'other'];
const VALID_DECISIONS = ['resolved_paid', 'resolved_unpaid', 'dismissed'];

async function saveProofImage(file) {
  if (!file) return '';
  const mime = String(file.mimetype || '').toLowerCase();
  const isPdf = mime === 'application/pdf';
  try {
    const uploaded = await uploadBufferToCloudinary(file.buffer, {
      folder: 'jobmatch/payment-proofs',
      resourceType: isPdf ? 'raw' : 'image',
      isDocument: isPdf,
    });
    return uploaded.secureUrl;
  } catch (err) {
    if (err?.statusCode !== 503) throw err;
    const extMap = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'application/pdf': '.pdf',
    };
    const ext = extMap[mime] || '.jpg';
    const dir = path.join(__dirname, '..', 'uploads', 'payment-proofs');
    await fs.promises.mkdir(dir, { recursive: true });
    const filename = `proof_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    await fs.promises.writeFile(path.join(dir, filename), file.buffer);
    return `/uploads/payment-proofs/${filename}`;
  }
}

// =============================================================================
// @desc    Worker/Student opens an Unpaid Salary / Wage Dispute
// @route   POST /api/disputes
// @access  Private — Worker or Student
// =============================================================================
router.post('/', protect, authorize('worker', 'student'), async (req, res) => {
  try {
    const { applicationId = null, shiftId = null, expectedAmount, workerNote = '' } = req.body;

    const cleanAppId = applicationId && mongoose.Types.ObjectId.isValid(applicationId) ? applicationId : null;
    const cleanShiftId = shiftId && mongoose.Types.ObjectId.isValid(shiftId) ? shiftId : null;

    if (!cleanAppId && !cleanShiftId) {
      return res.status(400).json({
        success: false,
        message: 'A valid applicationId or shiftId is required to file a payment dispute.',
      });
    }

    let employerId = null;
    let jobTitle = '';
    let derivedAmount = 0;

    if (cleanAppId) {
      const app = await Application.findOne({
        _id: cleanAppId,
        worker: req.user._id,
        status: { $in: ['accepted', 'completed'] },
      })
        .populate('job', 'title requiredSkill dailyWage')
        .lean();

      if (!app) {
        return res.status(403).json({
          success: false,
          message: 'You can only report unpaid wages on an accepted or completed application.',
        });
      }
      employerId = app.employer;
      jobTitle = app.job?.title || app.job?.requiredSkill || 'Confirmed Job';
      derivedAmount =
        Number(app.agreedTerms?.pay) ||
        Number(app.job?.dailyWage) ||
        0;
    } else if (cleanShiftId) {
      const shift = await UrgentShift.findOne({
        _id: cleanShiftId,
        acceptedBy: req.user._id,
        status: { $in: ['accepted', 'completed'] },
      }).lean();

      if (!shift) {
        return res.status(403).json({
          success: false,
          message: 'You can only report unpaid wages on a claimed urgent shift.',
        });
      }
      employerId = shift.employerId;
      jobTitle = shift.title || shift.tradeCategory || 'Urgent Shift';
      derivedAmount = Number(shift.payAmount) || 0;
    }

    const finalAmount =
      expectedAmount !== undefined && Number(expectedAmount) > 0
        ? Number(expectedAmount)
        : derivedAmount;

    if (!Number.isFinite(finalAmount) || finalAmount < 1) {
      return res.status(400).json({
        success: false,
        message: 'Expected unpaid amount must be at least ₹1.',
      });
    }

    const existing = await PaymentDispute.findOne({
      workerId: req.user._id,
      ...(cleanAppId ? { applicationId: cleanAppId } : { shiftId: cleanShiftId }),
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A payment dispute has already been opened for this shift.',
        dispute: existing,
      });
    }

    const dispute = await PaymentDispute.create({
      workerId: req.user._id,
      employerId,
      applicationId: cleanAppId,
      shiftId: cleanShiftId,
      jobTitle: String(jobTitle).trim().slice(0, 120),
      expectedAmount: Math.round(finalAmount),
      workerNote: typeof workerNote === 'string' ? workerNote.trim().slice(0, 500) : '',
      status: 'open',
    });

    const io = req.app.get('io');
    const workerName = req.user.name || 'Worker';
    await createAndEmitNotification({
      io,
      recipientId: employerId,
      senderUser: req.user,
      type: 'payment_dispute',
      message: `${workerName} reported an unpaid wage dispute (₹${dispute.expectedAmount}) for "${dispute.jobTitle}". Please submit payment proof.`,
      referenceId: String(dispute._id),
    });

    const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
    for (const adm of admins) {
      await createAndEmitNotification({
        io,
        recipientId: adm._id,
        senderUser: req.user,
        type: 'payment_dispute',
        message: `New wage dispute (₹${dispute.expectedAmount}) filed by ${workerName} for "${dispute.jobTitle}".`,
        referenceId: String(dispute._id),
      });
    }

    if (io) {
      io.to(`user:${String(employerId)}`).emit('payment_dispute_updated', {
        disputeId: String(dispute._id),
        status: dispute.status,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Unpaid wage dispute submitted. Employer and Admins have been notified.',
      dispute,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A payment dispute already exists for this job/shift.',
      });
    }
    console.error('create dispute error:', err);
    return res.status(500).json({ success: false, message: 'Server error creating payment dispute.' });
  }
});

// =============================================================================
// @desc    Get disputes for the logged-in Worker/Student or Employer
// @route   GET /api/disputes/my
// @access  Private — Worker, Student, Employer
// =============================================================================
router.get('/my', protect, authorize('worker', 'student', 'employer'), async (req, res) => {
  try {
    const isEmployer = req.user.role === 'employer';
    const query = isEmployer ? { employerId: req.user._id } : { workerId: req.user._id };

    const disputes = await PaymentDispute.find(query)
      .populate('workerId', 'name role phone avatarUrl')
      .populate('employerId', 'name role employerProfile.companyName unpaidDisputeStrikes')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const withAttendance = await attachAttendanceProof(disputes);

    const sanitized = withAttendance.map((d) => {
      const emp = d.employerId;
      const safeEmp =
        emp && emp.role === 'admin'
          ? { _id: emp._id, name: 'Admin', role: 'admin', unpaidDisputeStrikes: 0 }
          : emp;
      return { ...d, employerId: safeEmp };
    });

    const byApplicationId = {};
    const byShiftId = {};
    for (const d of sanitized) {
      if (d.applicationId) byApplicationId[String(d.applicationId)] = d;
      if (d.shiftId) byShiftId[String(d.shiftId)] = d;
    }

    return res.status(200).json({
      success: true,
      disputes: sanitized,
      byApplicationId,
      byShiftId,
    });
  } catch (err) {
    console.error('get my disputes error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading payment disputes.' });
  }
});

// =============================================================================
// @desc    Employer submits payment proof for a dispute
// @route   PATCH /api/disputes/:id/submit-proof
// @access  Private — Employer owner
// =============================================================================
router.patch(
  '/:id/submit-proof',
  protect,
  authorize('employer'),
  uploadLimiter,
  handleDocumentOrImageUpload('proofImage'),
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ success: false, message: 'Invalid dispute ID.' });
      }

      const dispute = await PaymentDispute.findById(id);
      if (!dispute) {
        return res.status(404).json({ success: false, message: 'Payment dispute not found.' });
      }

      if (String(dispute.employerId) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: 'Not authorized for this dispute.' });
      }

      if (!['open', 'proof_submitted'].includes(dispute.status)) {
        return res.status(400).json({
          success: false,
          message: 'This dispute has already been resolved by an Admin.',
        });
      }

      const {
        paymentMethod = 'upi',
        transactionId = '',
        paidAmount,
        paidAt,
        note = '',
      } = req.body;

      const cleanMethod = VALID_METHODS.includes(paymentMethod) ? paymentMethod : 'upi';
      const cleanTxnId = typeof transactionId === 'string' ? transactionId.trim().slice(0, 100) : '';
      const cleanNote = typeof note === 'string' ? note.trim().slice(0, 400) : '';
      const numericPaid =
        paidAmount !== undefined && paidAmount !== '' && Number.isFinite(Number(paidAmount))
          ? Math.max(0, Number(paidAmount))
          : dispute.expectedAmount;

      let proofImageUrl = dispute.employerProof?.proofImageUrl || '';
      if (req.file) {
        proofImageUrl = await saveProofImage(req.file);
      }

      const hasCashNote = cleanMethod === 'cash' && cleanNote.length >= 4;
      if (!cleanTxnId && !proofImageUrl && !hasCashNote) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a UTR / Transaction ID, upload a receipt screenshot, or add clear cash payment details.',
        });
      }

      let parsedPaidAt = new Date();
      if (paidAt) {
        const dt = new Date(paidAt);
        if (!Number.isNaN(dt.getTime())) parsedPaidAt = dt;
      }

      dispute.employerProof = {
        paymentMethod: cleanMethod,
        transactionId: cleanTxnId,
        paidAmount: numericPaid,
        paidAt: parsedPaidAt,
        proofImageUrl,
        note: cleanNote,
        submittedAt: new Date(),
      };
      dispute.status = 'proof_submitted';
      await dispute.save();

      const io = req.app.get('io');
      const empName = req.user.employerProfile?.companyName || req.user.name || 'Employer';

      await createAndEmitNotification({
        io,
        recipientId: dispute.workerId,
        senderUser: req.user,
        type: 'payment_dispute',
        message: `${empName} submitted payment proof for "${dispute.jobTitle}". Admin review is underway.`,
        referenceId: String(dispute._id),
      });

      const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
      for (const adm of admins) {
        await createAndEmitNotification({
          io,
          recipientId: adm._id,
          senderUser: req.user,
          type: 'payment_dispute',
          message: `Payment proof submitted by ${empName} for "${dispute.jobTitle}" (₹${numericPaid}) — ready for verification.`,
          referenceId: String(dispute._id),
        });
      }

      if (io) {
        io.to(`user:${String(dispute.workerId)}`).emit('payment_dispute_updated', {
          disputeId: String(dispute._id),
          status: dispute.status,
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Payment proof submitted for Admin verification.',
        dispute,
      });
    } catch (err) {
      console.error('submit payment proof error:', err);
      return res.status(500).json({ success: false, message: 'Server error submitting payment proof.' });
    }
  }
);

// =============================================================================
// @desc    Admin lists all payment disputes (pending proofs & open first)
// @route   GET /api/disputes/admin/all
// @access  Private — Admin only
// =============================================================================
router.get('/admin/all', protect, authorize('admin'), async (req, res) => {
  try {
    const disputes = await PaymentDispute.find({})
      .populate('workerId', 'name role phone email avatarUrl')
      .populate('employerId', 'name role phone email unpaidDisputeStrikes employerProfile.companyName')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    const withAttendance = await attachAttendanceProof(disputes);

    const priority = { proof_submitted: 0, open: 1, resolved_unpaid: 2, resolved_paid: 3, dismissed: 4 };
    withAttendance.sort((a, b) => {
      const pa = priority[a.status] ?? 9;
      const pb = priority[b.status] ?? 9;
      if (pa !== pb) return pa - pb;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return res.status(200).json({
      success: true,
      disputes: withAttendance,
    });
  } catch (err) {
    console.error('admin list disputes error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading disputes.' });
  }
});

// =============================================================================
// @desc    Admin resolves a payment dispute
// @route   PATCH /api/disputes/admin/:id/resolve
// @access  Private — Admin only
// =============================================================================
router.patch('/admin/:id/resolve', protect, authorize('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid dispute ID.' });
    }

    const { decision, decisionNote = '' } = req.body;
    if (!VALID_DECISIONS.includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be resolved_paid, resolved_unpaid, or dismissed.',
      });
    }

    const dispute = await PaymentDispute.findById(id);
    if (!dispute) {
      return res.status(404).json({ success: false, message: 'Dispute not found.' });
    }

    const wasAlreadyUnpaid = dispute.status === 'resolved_unpaid';
    const isUnpaid = decision === 'resolved_unpaid';

    dispute.status = decision;
    dispute.adminResolution = {
      resolvedBy: req.user._id,
      resolvedAt: new Date(),
      decisionNote: typeof decisionNote === 'string' ? decisionNote.trim().slice(0, 500) : '',
      employerFlagged: isUnpaid,
    };
    await dispute.save();

    if (isUnpaid && !wasAlreadyUnpaid) {
      await User.updateOne(
        { _id: dispute.employerId },
        { $inc: { unpaidDisputeStrikes: 1 } }
      );
    }

    const io = req.app.get('io');
    const summaryLabel =
      decision === 'resolved_paid'
        ? 'Payment verified as paid'
        : decision === 'resolved_unpaid'
          ? 'Confirmed unpaid — employer flagged'
          : 'Dispute dismissed';

    await Promise.all([
      createAndEmitNotification({
        io,
        recipientId: dispute.workerId,
        senderUser: req.user,
        type: 'payment_dispute',
        message: `Admin resolved your wage dispute for "${dispute.jobTitle}": ${summaryLabel}.`,
        referenceId: String(dispute._id),
      }),
      createAndEmitNotification({
        io,
        recipientId: dispute.employerId,
        senderUser: req.user,
        type: 'payment_dispute',
        message: `Admin resolved the wage dispute for "${dispute.jobTitle}": ${summaryLabel}.`,
        referenceId: String(dispute._id),
      }),
    ]);

    if (io) {
      const ev = { disputeId: String(dispute._id), status: dispute.status };
      io.to(`user:${String(dispute.workerId)}`).emit('payment_dispute_updated', ev);
      io.to(`user:${String(dispute.employerId)}`).emit('payment_dispute_updated', ev);
    }

    return res.status(200).json({
      success: true,
      message: `Dispute marked as ${decision}.`,
      dispute,
    });
  } catch (err) {
    console.error('admin resolve dispute error:', err);
    return res.status(500).json({ success: false, message: 'Server error resolving dispute.' });
  }
});

module.exports = router;
