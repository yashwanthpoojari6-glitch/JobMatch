const mongoose = require('mongoose');
const Application = require('../models/Application');
const JobPost = require('../models/JobPost');
const User = require('../models/User');
const PerformanceReview = require('../models/PerformanceReview');
const { computePerformanceScorecard } = require('../utils/scorecardEngine');
const { uploadBufferToCloudinary } = require('../utils/cloudinary');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const {
  maskJobAddressForViewer,
  hasActiveSafetyReport,
} = require('../utils/safetyHelpers');
const { getPublicGender } = require('../utils/tradeCategories');
const { awardLoyaltyPoints } = require('../utils/loyaltyHelpers');
const {
  createInitialShiftHandshake,
  ensureHandshakePins,
  serializeShiftHandshake,
} = require('../utils/handshakeHelpers');
const {
  INTERVIEW_MODES,
  sanitizeHttpsUrl,
  resolveCertificateEmployerName,
  ensureApplicationCertificate,
  deriveEffectivePipelineStage,
} = require('../utils/certificateHelpers');

function sanitizeAppForViewer(appDoc, viewerRole = 'worker') {
  if (!appDoc) return appDoc;
  const obj = typeof appDoc.toObject === 'function' ? appDoc.toObject() : { ...appDoc };
  return {
    ...obj,
    pipelineStage: deriveEffectivePipelineStage(obj),
    shiftHandshake: serializeShiftHandshake(obj.shiftHandshake, viewerRole, obj.status),
  };
}

const VALID_PAY_UNITS = new Set(['per_day', 'per_hour', 'per_shift', 'per_month', 'fixed']);
const PAY_UNIT_SHORT = {
  per_day: '/day',
  per_hour: '/hr',
  per_shift: '/shift',
  per_month: '/mo',
  fixed: ' fixed',
};

const parseOfferPayload = (rawBody = {}, fallbackPayUnit = 'per_day') => {
  let source = rawBody;
  if (rawBody?.negotiation !== undefined) {
    if (typeof rawBody.negotiation === 'string') {
      try {
        source = JSON.parse(rawBody.negotiation);
      } catch {
        return { error: 'Invalid negotiation payload format.' };
      }
    } else if (rawBody.negotiation && typeof rawBody.negotiation === 'object') {
      source = rawBody.negotiation;
    }
  }

  const hasCustomOffer =
    source?.hasCustomOffer === true ||
    source?.hasCustomOffer === 'true' ||
    rawBody?.hasCustomOffer === true ||
    rawBody?.hasCustomOffer === 'true';

  const rawPay = source?.proposedPay;
  let proposedPay = null;
  if (rawPay !== undefined && rawPay !== null && String(rawPay).trim() !== '') {
    const num = Number(rawPay);
    if (!Number.isFinite(num) || num <= 0 || num > 10000000) {
      return { error: 'Proposed pay must be a valid positive number.' };
    }
    proposedPay = Math.round(num);
  }

  const rawUnit = typeof source?.payUnit === 'string' ? source.payUnit.trim() : '';
  const payUnit = VALID_PAY_UNITS.has(rawUnit)
    ? rawUnit
    : VALID_PAY_UNITS.has(fallbackPayUnit)
      ? fallbackPayUnit
      : 'per_day';

  const proposedTimeWindow =
    typeof source?.proposedTimeWindow === 'string'
      ? source.proposedTimeWindow.trim().slice(0, 100)
      : '';
  const proposedStartDate =
    typeof source?.proposedStartDate === 'string'
      ? source.proposedStartDate.trim().slice(0, 60)
      : '';
  const customTerms =
    typeof source?.customTerms === 'string'
      ? source.customTerms.trim().slice(0, 400)
      : '';

  const hasAnyTerm = Boolean(
    proposedPay !== null || proposedTimeWindow || proposedStartDate || customTerms
  );

  return {
    hasCustomOffer,
    proposedPay,
    payUnit,
    proposedTimeWindow,
    proposedStartDate,
    customTerms,
    hasAnyTerm,
  };
};

const formatOfferSnippet = (offer = {}) => {
  const parts = [];
  if (offer.proposedPay !== null && offer.proposedPay !== undefined) {
    parts.push(`₹${Number(offer.proposedPay).toLocaleString('en-IN')}${PAY_UNIT_SHORT[offer.payUnit] || '/day'}`);
  }
  if (offer.proposedTimeWindow) parts.push(offer.proposedTimeWindow);
  if (offer.proposedStartDate) parts.push(offer.proposedStartDate);
  return parts.join(', ');
};

const appendOfferHistory = (negotiation, entry) => {
  const next = Array.isArray(negotiation.offerHistory) ? [...negotiation.offerHistory] : [];
  next.push({
    ...entry,
    createdAt: new Date(),
  });
  negotiation.offerHistory = next.slice(-20);
};

const parsePairWorkPayload = async (rawBody = {}) => {
  let src = rawBody?.pairWork;
  if (typeof src === 'string') {
    try {
      src = JSON.parse(src);
    } catch {
      return { error: 'Invalid pairWork payload format.' };
    }
  }
  if (!src || typeof src !== 'object') {
    return { provided: false, data: null };
  }

  const isPairApplication = src.isPairApplication === true || src.isPairApplication === 'true';
  if (!isPairApplication) {
    return {
      provided: true,
      data: {
        isPairApplication: false,
        partnerName: '',
        partnerPhone: '',
        partnerUserId: null,
        partnerRelation: '',
      },
    };
  }

  const partnerName = typeof src.partnerName === 'string' ? src.partnerName.trim().slice(0, 80) : '';
  const partnerRelation =
    typeof src.partnerRelation === 'string' ? src.partnerRelation.trim().slice(0, 40) : '';
  let partnerPhone = '';
  if (typeof src.partnerPhone === 'string' && src.partnerPhone.trim()) {
    partnerPhone = src.partnerPhone.trim().replace(/[^\d+]/g, '').slice(0, 20);
  }

  let partnerUserId = null;
  if (src.partnerUserId && mongoose.Types.ObjectId.isValid(src.partnerUserId)) {
    const found = await User.findById(src.partnerUserId).select('name role').lean();
    if (!found || found.role === 'admin') {
      return { error: 'Invalid JobMatch partner account.' };
    }
    partnerUserId = found._id;
  }

  if (!partnerName && !partnerUserId) {
    return { error: 'Please provide your partner name when applying as a pair.' };
  }

  return {
    provided: true,
    data: {
      isPairApplication: true,
      partnerName,
      partnerPhone,
      partnerUserId,
      partnerRelation,
    },
  };
};

const claimShiftSlotAtomically = async (jobId, isPair = false) => {
  let updatedJob = null;
  if (isPair) {
    updatedJob = await JobPost.findOneAndUpdate(
      {
        _id: jobId,
        status: 'open',
        workersNeeded: { $gte: 2 },
        $expr: {
          $lte: [
            { $add: [{ $ifNull: ['$hiredCount', 0] }, 2] },
            { $ifNull: ['$workersNeeded', 1] },
          ],
        },
      },
      { $inc: { hiredCount: 2 } },
      { new: true }
    );
  }
  if (!updatedJob) {
    updatedJob = await JobPost.findOneAndUpdate(
      {
        _id: jobId,
        status: 'open',
        $expr: {
          $lt: [{ $ifNull: ['$hiredCount', 0] }, { $ifNull: ['$workersNeeded', 1] }],
        },
      },
      { $inc: { hiredCount: 1 } },
      { new: true }
    );
  }

  if (!updatedJob) {
    return { ok: false, job: null, autoClosed: false };
  }

  let autoClosed = false;
  const targetNeeded = updatedJob.workersNeeded || 1;
  if (updatedJob.hiredCount >= targetNeeded && updatedJob.status === 'open') {
    updatedJob.status = 'closed';
    await updatedJob.save();
    autoClosed = true;
  }

  return { ok: true, job: updatedJob, autoClosed };
};

// =============================================================================
// @desc    Apply for a job
// @route   POST /api/applications
// @access  Private — Worker only
//
// Body: { "jobId": "<ObjectId>", "coverNote": "optional message" }
// =============================================================================
const applyForJob = async (req, res) => {
  try {
    const { jobId, coverNote } = req.body;

    // ------ Validate input --------------------------------------------------
    if (!jobId) {
      return res.status(400).json({
        success: false,
        message: 'jobId is required.',
      });
    }

    // ------ Fetch the job to validate it exists and is open ------------------
    const job = await JobPost.findById(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    if (job.status !== 'open') {
      return res.status(400).json({
        success: false,
        message: `Cannot apply — this job is currently '${job.status}'.`,
      });
    }

    if (job.flagged) {
      return res.status(400).json({
        success: false,
        message: 'Cannot apply — this job has been flagged by an admin.',
      });
    }

    // ------ Prevent duplicate applications ----------------------------------
    const existingApplication = await Application.findOne({
      worker: req.user._id,
      job: jobId,
    });

    if (existingApplication) {
      return res.status(409).json({
        success: false,
        message: 'You have already applied for this job.',
      });
    }

    // ------ Optional Voice Note Pitch / Student PDF Resume upload -----------
    let voiceNoteUrl =
      typeof req.body?.voiceNoteUrl === 'string' ? req.body.voiceNoteUrl.trim() : '';
    let voiceNoteDuration = Math.min(
      120,
      Math.max(0, Math.round(Number(req.body?.voiceNoteDuration || req.body?.duration) || 0))
    );

    const voiceNoteFile = req.file || req.files?.voiceNote?.[0] || null;
    if (voiceNoteFile) {
      const uploaded = await uploadBufferToCloudinary(voiceNoteFile.buffer, {
        folder: 'jobmatch/voice',
        resourceType: 'video',
        isAudio: true,
      });
      voiceNoteUrl = uploaded.secureUrl;
    }

    let resumeUrl = '';
    let resumeFileName = '';
    const resumeFile = req.files?.resume?.[0] || null;
    const attachProfileResume =
      req.body?.attachProfileResume === true || req.body?.attachProfileResume === 'true';

    if (resumeFile) {
      const uploadedResume = await uploadBufferToCloudinary(resumeFile.buffer, {
        folder: 'jobmatch/resumes',
        resourceType: 'auto',
        isDocument: true,
      });
      resumeUrl = uploadedResume.rawSecureUrl || uploadedResume.secureUrl;
      resumeFileName =
        String(resumeFile.originalname || 'Resume.pdf')
          .trim()
          .slice(0, 180) || 'Resume.pdf';
    } else if (attachProfileResume) {
      const applicant = await User.findById(req.user._id)
        .select('resumeUrl resumeFileName studentProfile.codingProfiles.resumeUrl')
        .lean();
      resumeUrl =
        applicant?.resumeUrl || applicant?.studentProfile?.codingProfiles?.resumeUrl || '';
      resumeFileName = applicant?.resumeFileName || (resumeUrl ? 'Resume.pdf' : '');
    }

    // ------ Parse Optional Pair-Work Payload --------------------------------
    const parsedPair = await parsePairWorkPayload(req.body);
    if (parsedPair.error) {
      return res.status(400).json({ success: false, message: parsedPair.error });
    }

    // ------ Parse Optional Custom Offer / Negotiation Terms -----------------
    const parsedOffer = parseOfferPayload(req.body, 'per_day');
    if (parsedOffer.error) {
      return res.status(400).json({ success: false, message: parsedOffer.error });
    }
    if (parsedOffer.hasCustomOffer && !parsedOffer.hasAnyTerm) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one custom term (pay, time window, start date, or note).',
      });
    }

    const useCustomOffer = Boolean(parsedOffer.hasCustomOffer && parsedOffer.hasAnyTerm);
    const negotiationData = useCustomOffer
      ? {
          hasCustomOffer: true,
          proposedPay: parsedOffer.proposedPay,
          payUnit: parsedOffer.payUnit,
          proposedTimeWindow: parsedOffer.proposedTimeWindow,
          proposedStartDate: parsedOffer.proposedStartDate,
          customTerms: parsedOffer.customTerms,
          negotiationStatus: 'pending_employer',
          lastUpdatedBy: 'applicant',
          offerHistory: [
            {
              actorRole: 'applicant',
              actorId: req.user._id,
              proposedPay: parsedOffer.proposedPay,
              payUnit: parsedOffer.payUnit,
              proposedTimeWindow: parsedOffer.proposedTimeWindow,
              proposedStartDate: parsedOffer.proposedStartDate,
              customTerms: parsedOffer.customTerms,
              action: 'proposed',
              createdAt: new Date(),
            },
          ],
        }
      : {
          hasCustomOffer: false,
          negotiationStatus: 'none',
          lastUpdatedBy: '',
        };

    // ------ Create the application ------------------------------------------
    const application = await Application.create({
      worker: req.user._id,
      job: jobId,
      employer: job.employer, // pulled from the job document
      coverNote: typeof coverNote === 'string' ? coverNote.trim() : '',
      voiceNoteUrl,
      voiceNoteDuration,
      resumeUrl,
      resumeFileName,
      negotiation: negotiationData,
      ...(parsedPair.data ? { pairWork: parsedPair.data } : {}),
    });

    if (useCustomOffer || parsedPair.data?.isPairApplication) {
      const jobTitle = job.title || job.requiredSkill || 'Shift';
      const snippet = useCustomOffer ? formatOfferSnippet(parsedOffer) : '';
      const actorName = req.user.name || 'An applicant';
      const pairNote = parsedPair.data?.isPairApplication
        ? ` as a pair with ${parsedPair.data.partnerName || 'a partner'}`
        : '';
      const notifMsg = snippet
        ? `${actorName} applied${pairNote} (${snippet}) for ${jobTitle}`
        : `${actorName} applied${pairNote} for ${jobTitle}`;
      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: job.employer,
        senderUser: req.user,
        type: 'offer_proposed',
        message: notifMsg.slice(0, 300),
        referenceId: application._id,
      }).catch((notifErr) => console.error('Offer notification error:', notifErr));
    }

    res.status(201).json({
      success: true,
      message: useCustomOffer
        ? 'Application & custom offer sent to employer.'
        : 'Application submitted successfully.',
      data: sanitizeAppForViewer(application, 'worker'),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'You have already applied for this job.',
      });
    }
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('ApplyForJob Error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting application.' });
  }
};

// =============================================================================
// @desc    Get all applications received by the logged-in employer
// @route   GET /api/applications/employer
// @access  Private — Employer only
// =============================================================================
const getEmployerApplications = async (req, res) => {
  try {
    const { status, page, limit } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const filter = { employer: req.user._id };
    if (status) filter.status = status;

    const total = await Application.countDocuments(filter);

    const applications = await Application.find(filter)
      .populate(
        'worker',
        'name phone avatarUrl role gender resumeUrl resumeFileName resumeUpdatedAt workerProfile studentProfile performanceStats'
      )
      .populate(
        'pairWork.partnerUserId',
        'name role avatarUrl workerProfile.isVerifiedWorker'
      )
      .populate('job', 'requiredSkill dailyWage payUnit workFormat timeSlot categoryGroup title status workersNeeded hiredCount pairFriendly shiftTiming payoutFrequency')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Batch-compute tamper-proof performanceScore & performanceTier for each applicant
    const workerIds = Array.from(
      new Set(applications.map((a) => a.worker?._id && String(a.worker._id)).filter(Boolean))
    );
    const completedApps = workerIds.length
      ? await Application.find({ worker: { $in: workerIds }, status: 'completed' })
        .select('worker status employerRating')
        .lean()
      : [];
    const appsByWorker = {};
    for (const ca of completedApps) {
      const k = String(ca.worker);
      if (!appsByWorker[k]) appsByWorker[k] = [];
      appsByWorker[k].push(ca);
    }

    const lazyBackfills = [];
    const enrichedApplications = applications.map((app) => {
      let effectiveHandshake = app.shiftHandshake;
      if (app.status === 'accepted') {
        const ensured = ensureHandshakePins(app.shiftHandshake);
        if (ensured.changed) {
          effectiveHandshake = ensured.handshake;
          lazyBackfills.push(
            Application.updateOne(
              { _id: app._id },
              { $set: { shiftHandshake: ensured.handshake } }
            ).catch(() => null)
          );
        }
      }
      const serializedHandshake = serializeShiftHandshake(
        effectiveHandshake,
        'employer',
        app.status
      );

      if (!app.worker) {
        return {
          ...app,
          pipelineStage: deriveEffectivePipelineStage(app),
          shiftHandshake: serializedHandshake,
        };
      }
      const sc = computePerformanceScorecard(
        app.worker,
        appsByWorker[String(app.worker._id)] || []
      );
      const safePartnerUser =
        app.pairWork?.partnerUserId?.role === 'admin' ? null : app.pairWork?.partnerUserId || null;
      return {
        ...app,
        status: app.status === 'cancelled_safety' ? 'cancelled' : app.status,
        pipelineStage: deriveEffectivePipelineStage(app),
        safetyCancelled: undefined,
        safetyCancelReason: undefined,
        safetyCancelledAt: undefined,
        shiftHandshake: serializedHandshake,
        ...(app.pairWork
          ? { pairWork: { ...app.pairWork, partnerUserId: safePartnerUser } }
          : {}),
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
        worker: {
          ...app.worker,
          gender: getPublicGender(app.worker),
          performanceScore: sc ? sc.overallScore : 0,
          performanceTier: sc ? sc.tier : 'Rising',
        },
      };
    });

    if (lazyBackfills.length > 0) {
      await Promise.all(lazyBackfills);
    }

    res.status(200).json({
      success: true,
      count: enrichedApplications.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: enrichedApplications,
    });
  } catch (error) {
    console.error('GetEmployerApplications Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching applications.' });
  }
};

// =============================================================================
// @desc    Accept or reject an application
//          On ACCEPT: increment job.hiredCount.
//          If job.hiredCount >= job.workersNeeded, auto-close the job (status: 'closed')
// @route   PATCH /api/applications/:id/status
// @access  Private — Employer only (must own the application)
// =============================================================================
const updateApplicationStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = ['accepted', 'rejected'];
    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status is required and must be one of: ${allowedStatuses.join(', ')}.`,
      });
    }

    const application = await Application.findById(req.params.id);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found.',
      });
    }

    if (application.employer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this application.',
      });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `This application has already been '${application.status}'.`,
      });
    }

    application.status = status;
    if (status === 'accepted') {
      application.pipelineStage = 'hired';
      application.shiftHandshake = createInitialShiftHandshake();
    } else if (status === 'rejected') {
      application.pipelineStage = 'rejected';
    }
    await application.save();

    // ── Multi-Worker Headcount & Auto-Close Logic ─────────────────────────────
    let autoClosed = false;
    let currentHired = 0;
    let targetNeeded = 1;

    if (status === 'accepted') {
      const job = await JobPost.findById(application.job);
      if (job) {
        targetNeeded = job.workersNeeded || 1;
        const remainingSlots = Math.max(0, targetNeeded - (job.hiredCount || 0));
        const slotsToCount =
          Boolean(application.pairWork?.isPairApplication) && targetNeeded >= 2 && remainingSlots >= 2
            ? 2
            : 1;
        job.hiredCount = Math.min(targetNeeded, (job.hiredCount || 0) + slotsToCount);
        currentHired = job.hiredCount;

        if (job.hiredCount >= targetNeeded && job.status === 'open') {
          job.status = 'closed';
          autoClosed = true;
        }

        await job.save();
      }
    }

    const message = autoClosed
      ? `Application accepted! Headcount filled (${currentHired}/${targetNeeded}) — job automatically closed.`
      : status === 'accepted'
        ? `Application accepted (${currentHired}/${targetNeeded} hired).`
        : 'Application rejected.';

    res.status(200).json({
      success: true,
      message,
      data: sanitizeAppForViewer(application, 'employer'),
      autoClosed,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('UpdateApplicationStatus Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating application.' });
  }
};

// =============================================================================
// @desc    Get logged-in worker's own applications (including completed & ratings)
// @route   GET /api/applications/my
// @access  Private — Worker & Student
// =============================================================================
const getWorkerApplications = async (req, res) => {
  try {
    const applications = await Application.find({ worker: req.user._id })
      .populate(
        'job',
        'title requiredSkill dailyWage payUnit workFormat timeSlot categoryGroup status location city pincode exactAddress employer workersNeeded hiredCount isUrgent shiftTiming payoutFrequency'
      )
      .populate('employer', 'name phone email role gender employerProfile employerSafetyStats performanceStats unpaidDisputeStrikes')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const sanitizedApps = applications.map((app) => {
      const isConfirmed = app.status === 'accepted' || app.status === 'completed';
      const maskedJob = app.job
        ? maskJobAddressForViewer(app.job, req.user, isConfirmed)
        : app.job;
      const sanitizedEmployer = app.employer
        ? {
            ...app.employer,
            name: app.employer.role === 'admin' ? 'Admin' : app.employer.name,
            phone: app.employer.role === 'admin' ? '' : app.employer.phone,
            email: app.employer.role === 'admin' ? '' : app.employer.email,
            gender: getPublicGender(app.employer),
            employerProfile: app.employer.role === 'admin' ? null : app.employer.employerProfile,
            hasEShramCard: false,
            employerSafetyStats:
              app.employer.role === 'admin'
                ? {
                    avgRating: 0,
                    reviewCount: 0,
                    safeEnvironmentPct: 0,
                    respectfulPct: 0,
                    onTimePaymentPct: 0,
                  }
                : app.employer.employerSafetyStats,
            unpaidDisputeStrikes:
              app.employer.role === 'admin' ? 0 : Number(app.employer.unpaidDisputeStrikes || 0),
            performanceStats:
              app.employer.role === 'admin'
                ? { avgRating: 0, reviewCount: 0 }
                : {
                    avgRating: Number(app.employer.performanceStats?.avgRating || 0),
                    reviewCount: Number(app.employer.performanceStats?.reviewCount || 0),
                  },
          }
        : app.employer;
      return {
        ...app,
        pipelineStage: deriveEffectivePipelineStage(app),
        shiftHandshake: serializeShiftHandshake(app.shiftHandshake, 'worker', app.status),
        employer: sanitizedEmployer,
        job: maskedJob,
      };
    });

    res.status(200).json({
      success: true,
      count: sanitizedApps.length,
      data: sanitizedApps,
    });
  } catch (error) {
    console.error('getWorkerApplications Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching your applications.' });
  }
};

// =============================================================================
// @desc    Mark an accepted shift application as Completed
// @route   PATCH /api/jobs/:jobId/applications/:applicationId/complete
// @access  Private — Employer only (job owner)
// =============================================================================
const completeShiftApplication = async (req, res) => {
  try {
    const { jobId, applicationId } = req.params;

    const job = await JobPost.findById(jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found.' });
    }
    if (String(job.employer) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the posting employer can complete this shift.' });
    }

    const application = await Application.findOne({ _id: applicationId, job: jobId });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found for this job.' });
    }
    if (application.status !== 'accepted') {
      return res.status(400).json({
        success: false,
        message: `Only accepted applications can be marked completed (current status: '${application.status}').`,
      });
    }

    application.status = 'completed';
    application.pipelineStage = 'completed';
    application.completedAt = new Date();
    const certRes = ensureApplicationCertificate(application, job, req.user);
    if (certRes.changed) {
      application.certificate = certRes.certificate;
    }
    await application.save();

    // Atomically increment completedShiftsCount on both worker and employer and award loyalty points
    await Promise.all([
      User.updateOne({ _id: application.worker }, { $inc: { 'workerProfile.completedShiftsCount': 1 } }),
      User.updateOne({ _id: application.employer }, { $inc: { 'employerProfile.completedShiftsCount': 1 } }),
      awardLoyaltyPoints({
        userId: application.worker,
        points: 40,
        reason: `Completed shift: ${job.title || job.requiredSkill || 'Job'}`,
        eventKey: `shift_complete:${application._id}`,
      }),
      awardLoyaltyPoints({
        userId: application.employer,
        points: 25,
        reason: `Completed hiring shift: ${job.title || job.requiredSkill || 'Job'}`,
        eventKey: `shift_complete:${application._id}`,
      }),
    ]);

    const safeCompletedApp = sanitizeAppForViewer(application, 'employer');
    res.status(200).json({
      success: true,
      message: 'Shift marked as completed! Both sides can now leave a verified rating.',
      application: safeCompletedApp,
      data: safeCompletedApp,
    });
  } catch (error) {
    console.error('completeShiftApplication Error:', error);
    res.status(500).json({ success: false, message: 'Server error completing shift.' });
  }
};

// =============================================================================
// @desc    Employer rates Worker after shift completion (Punctuality & Skill)
// @route   POST /api/jobs/:jobId/applications/:applicationId/rate-worker
// @access  Private — Employer only
// =============================================================================
const rateWorkerForShift = async (req, res) => {
  try {
    const { jobId, applicationId } = req.params;
    const punctuality = Number(req.body.punctuality);
    const skill = Number(req.body.skill);
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim().slice(0, 240) : '';

    if (!Number.isInteger(punctuality) || punctuality < 1 || punctuality > 5 || !Number.isInteger(skill) || skill < 1 || skill > 5) {
      return res.status(400).json({ success: false, message: 'Punctuality and Work Skill ratings must be integers from 1 to 5.' });
    }

    const job = await JobPost.findById(jobId);
    if (!job || String(job.employer) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized to rate this application.' });
    }

    const application = await Application.findOne({ _id: applicationId, job: jobId });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }
    if (application.status !== 'completed') {
      return res.status(400).json({ success: false, message: 'Shift must be marked completed before rating.' });
    }
    if (application.employerRating?.ratedAt) {
      return res.status(400).json({ success: false, message: 'You have already rated this worker for this shift.' });
    }

    const overall = Number(((punctuality + skill) / 2).toFixed(1));

    // Anti-Retaliation Guard: prevent employers with active SafetyReport from lowering worker score
    if (overall < 4) {
      const hasReport = await hasActiveSafetyReport(application.worker, req.user._id);
      if (hasReport) {
        return res.status(403).json({
          success: false,
          message:
            'Action blocked by Two-Way Safety Anti-Retaliation Lock while a safety report is under review.',
        });
      }
    }

    application.employerRating = {
      punctuality,
      skill,
      overall,
      comment,
      ratedAt: new Date(),
    };
    await application.save();

    // Recalculate worker's averageRating & totalRatings across all rated completed applications
    const ratedApps = await Application.find({
      worker: application.worker,
      status: 'completed',
      'employerRating.ratedAt': { $ne: null },
    }).select('employerRating.overall');

    const totalRatings = ratedApps.length;
    const sum = ratedApps.reduce((acc, a) => acc + (Number(a.employerRating?.overall) || 0), 0);
    const averageRating = totalRatings > 0 ? Number((sum / totalRatings).toFixed(1)) : 0;

    await User.updateOne(
      { _id: application.worker },
      {
        $set: {
          'workerProfile.averageRating': averageRating,
          'workerProfile.totalRatings': totalRatings,
        },
      }
    );

    res.status(200).json({
      success: true,
      message: 'Worker rating submitted!',
      application: sanitizeAppForViewer(application, 'employer'),
      workerStats: { averageRating, totalRatings },
    });
  } catch (error) {
    console.error('rateWorkerForShift Error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting worker rating.' });
  }
};

// =============================================================================
// @desc    Worker rates Employer after shift completion (Timely Pay & Safe Site)
// @route   POST /api/jobs/:jobId/applications/:applicationId/rate-employer
// @access  Private — Worker & Student
// =============================================================================
const rateEmployerForShift = async (req, res) => {
  try {
    const { jobId, applicationId } = req.params;
    const timelyPayment = Number(req.body.timelyPayment);
    const safeSite = Number(req.body.safeSite);
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim().slice(0, 240) : '';

    if (!Number.isInteger(timelyPayment) || timelyPayment < 1 || timelyPayment > 5 || !Number.isInteger(safeSite) || safeSite < 1 || safeSite > 5) {
      return res.status(400).json({ success: false, message: 'Timely Payment and Safe Work Site ratings must be integers from 1 to 5.' });
    }

    const application = await Application.findOne({ _id: applicationId, job: jobId });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }
    if (String(application.worker) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the assigned worker can rate this employer.' });
    }
    if (application.status !== 'completed') {
      return res.status(400).json({ success: false, message: 'Shift must be marked completed before rating.' });
    }
    if (application.workerRating?.ratedAt) {
      return res.status(400).json({ success: false, message: 'You have already rated this employer for this shift.' });
    }

    const overall = Number(((timelyPayment + safeSite) / 2).toFixed(1));
    application.workerRating = {
      timelyPayment,
      safeSite,
      overall,
      comment,
      ratedAt: new Date(),
    };
    await application.save();

    // Recalculate employer's timelyPaymentAvg, safeSiteAvg, averageRating, and totalRatings
    const ratedApps = await Application.find({
      employer: application.employer,
      status: 'completed',
      'workerRating.ratedAt': { $ne: null },
    }).select('workerRating');

    const totalRatings = ratedApps.length;
    const paySum = ratedApps.reduce((acc, a) => acc + (Number(a.workerRating?.timelyPayment) || 0), 0);
    const safeSum = ratedApps.reduce((acc, a) => acc + (Number(a.workerRating?.safeSite) || 0), 0);
    const overallSum = ratedApps.reduce((acc, a) => acc + (Number(a.workerRating?.overall) || 0), 0);

    const timelyPaymentAvg = totalRatings > 0 ? Number((paySum / totalRatings).toFixed(1)) : 0;
    const safeSiteAvg = totalRatings > 0 ? Number((safeSum / totalRatings).toFixed(1)) : 0;
    const averageRating = totalRatings > 0 ? Number((overallSum / totalRatings).toFixed(1)) : 0;

    await User.updateOne(
      { _id: application.employer },
      {
        $set: {
          'employerProfile.timelyPaymentAvg': timelyPaymentAvg,
          'employerProfile.safeSiteAvg': safeSiteAvg,
          'employerProfile.averageRating': averageRating,
          'employerProfile.totalRatings': totalRatings,
        },
      }
    );

    res.status(200).json({
      success: true,
      message: 'Employer rating submitted!',
      application: sanitizeAppForViewer(application, 'worker'),
      employerStats: { timelyPaymentAvg, safeSiteAvg, averageRating, totalRatings },
    });
  } catch (error) {
    console.error('rateEmployerForShift Error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting employer rating.' });
  }
};

// =============================================================================
// @desc    Applicant updates custom offer OR accepts/declines employer counter
// @route   PATCH /api/applications/:id/offer
// @access  Private — Worker or Student (must own the application)
// =============================================================================
const updateApplicantOffer = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    if (String(application.worker) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this offer.',
      });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Cannot update offer — application is already '${application.status}'.`,
      });
    }

    const job = await JobPost.findById(application.job);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Associated job not found.' });
    }

    if (!application.negotiation) {
      application.negotiation = {};
    }

    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : 'update';
    const jobTitle = job.title || job.requiredSkill || 'Shift';
    const actorName = req.user.name || 'Applicant';

    if (action === 'accept_counter') {
      if (application.negotiation.negotiationStatus !== 'pending_applicant') {
        return res.status(400).json({
          success: false,
          message: 'No pending employer counter-offer to accept.',
        });
      }

      const claimed = await claimShiftSlotAtomically(
        job._id,
        Boolean(application.pairWork?.isPairApplication)
      );
      if (!claimed.ok) {
        return res.status(409).json({
          success: false,
          message: 'This shift/job is no longer open or all worker spots are filled.',
        });
      }

      const neg = application.negotiation;
      neg.agreedTerms = {
        pay: neg.proposedPay ?? job.dailyWage ?? null,
        payUnit: neg.payUnit || 'per_day',
        timeWindow: neg.proposedTimeWindow || '',
        startDate: neg.proposedStartDate || '',
        terms: neg.customTerms || '',
        agreedAt: new Date(),
      };
      neg.negotiationStatus = 'accepted';
      neg.lastUpdatedBy = 'applicant';
      application.status = 'accepted';
      application.pipelineStage = 'hired';
      application.shiftHandshake = createInitialShiftHandshake();

      appendOfferHistory(neg, {
        actorRole: 'applicant',
        actorId: req.user._id,
        proposedPay: neg.agreedTerms.pay,
        payUnit: neg.agreedTerms.payUnit,
        proposedTimeWindow: neg.agreedTerms.timeWindow,
        proposedStartDate: neg.agreedTerms.startDate,
        customTerms: neg.agreedTerms.terms,
        action: 'accepted',
      });

      await application.save();

      const snippet = formatOfferSnippet(neg);
      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: application.employer,
        senderUser: req.user,
        type: 'offer_accepted',
        message: `${actorName} accepted your counter-offer${snippet ? ` (${snippet})` : ''} for ${jobTitle}`.slice(0, 300),
        referenceId: application._id,
      }).catch((err) => console.error('Offer accepted notification error:', err));

      const io = req.app.get('io');
      if (io) {
        io.to(`user:${String(application.employer)}`).emit('shift_handshake_updated', {
          type: 'pins_ready',
          applicationId: String(application._id),
          shiftId: null,
          jobTitle,
          workerName: actorName,
          handshake: serializeShiftHandshake(
            application.shiftHandshake,
            'employer',
            application.status
          ),
        });
      }

      return res.status(200).json({
        success: true,
        message: claimed.autoClosed
          ? 'Counter-offer accepted! Shift filled and automatically closed.'
          : 'Counter-offer accepted and terms locked!',
        data: sanitizeAppForViewer(application, 'worker'),
        autoClosed: claimed.autoClosed,
      });
    }

    if (action === 'decline_counter') {
      if (application.negotiation.negotiationStatus !== 'pending_applicant') {
        return res.status(400).json({
          success: false,
          message: 'No pending employer counter-offer to decline.',
        });
      }

      const neg = application.negotiation;
      const reason =
        typeof req.body?.declineReason === 'string'
          ? req.body.declineReason.trim().slice(0, 300)
          : '';
      neg.negotiationStatus = 'declined';
      neg.lastUpdatedBy = 'applicant';
      neg.declineReason = reason;

      appendOfferHistory(neg, {
        actorRole: 'applicant',
        actorId: req.user._id,
        proposedPay: neg.proposedPay ?? null,
        payUnit: neg.payUnit || 'per_day',
        proposedTimeWindow: neg.proposedTimeWindow || '',
        proposedStartDate: neg.proposedStartDate || '',
        customTerms: reason || neg.customTerms || '',
        action: 'declined',
      });

      await application.save();

      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: application.employer,
        senderUser: req.user,
        type: 'offer_declined',
        message: `${actorName} declined the counter-offer for ${jobTitle}`.slice(0, 300),
        referenceId: application._id,
      }).catch((err) => console.error('Offer declined notification error:', err));

      return res.status(200).json({
        success: true,
        message: 'Counter-offer declined.',
        data: sanitizeAppForViewer(application, 'worker'),
      });
    }

    // Default: Propose or update offer / pair details by applicant
    const parsedPair = await parsePairWorkPayload(req.body);
    if (parsedPair.error) {
      return res.status(400).json({ success: false, message: parsedPair.error });
    }
    const parsedOffer = parseOfferPayload(req.body, application.negotiation.payUnit || 'per_day');
    if (parsedOffer.error) {
      return res.status(400).json({ success: false, message: parsedOffer.error });
    }
    if (!parsedOffer.hasAnyTerm && !parsedPair.provided) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one term (pay, time window, start date, or note).',
      });
    }

    if (parsedPair.provided && parsedPair.data) {
      application.pairWork = parsedPair.data;
    }

    const neg = application.negotiation;
    const hadOffer = Boolean(neg.hasCustomOffer);
    if (parsedOffer.hasAnyTerm) {
      neg.hasCustomOffer = true;
      neg.proposedPay = parsedOffer.proposedPay;
      neg.payUnit = parsedOffer.payUnit;
      neg.proposedTimeWindow = parsedOffer.proposedTimeWindow;
      neg.proposedStartDate = parsedOffer.proposedStartDate;
      neg.customTerms = parsedOffer.customTerms;
      neg.negotiationStatus = 'pending_employer';
      neg.lastUpdatedBy = 'applicant';
      neg.declineReason = '';

      appendOfferHistory(neg, {
        actorRole: 'applicant',
        actorId: req.user._id,
        proposedPay: parsedOffer.proposedPay,
        payUnit: parsedOffer.payUnit,
        proposedTimeWindow: parsedOffer.proposedTimeWindow,
        proposedStartDate: parsedOffer.proposedStartDate,
        customTerms: parsedOffer.customTerms,
        action: hadOffer ? 'updated' : 'proposed',
      });
    }

    await application.save();

    const snippet = formatOfferSnippet(parsedOffer);
    await createAndEmitNotification({
      io: req.app.get('io'),
      recipientId: application.employer,
      senderUser: req.user,
      type: hadOffer ? 'offer_updated' : 'offer_proposed',
      message: `${actorName} ${hadOffer ? 'updated their offer' : 'sent a custom offer'}${snippet ? ` (${snippet})` : ''} for ${jobTitle}`.slice(0, 300),
      referenceId: application._id,
    }).catch((err) => console.error('Offer update notification error:', err));

    return res.status(200).json({
      success: true,
      message: hadOffer ? 'Your offer has been updated.' : 'Custom offer sent to employer.',
      data: sanitizeAppForViewer(application, 'worker'),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('updateApplicantOffer Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating offer.' });
  }
};

// =============================================================================
// @desc    Employer accepts, counter-offers, or declines an applicant's offer
// @route   PATCH /api/applications/:id/offer-decision
// @access  Private — Employer only (must own the job/application)
// =============================================================================
const decideApplicationOffer = async (req, res) => {
  try {
    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';
    if (!['accept', 'counter', 'decline'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "action is required and must be 'accept', 'counter', or 'decline'.",
      });
    }

    const application = await Application.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    if (String(application.employer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to decide on this offer.',
      });
    }

    if (application.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `This application has already been '${application.status}'.`,
      });
    }

    const job = await JobPost.findById(application.job);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Associated job not found.' });
    }

    if (!application.negotiation) {
      application.negotiation = {};
    }

    const neg = application.negotiation;
    const jobTitle = job.title || job.requiredSkill || 'Shift';
    const empName = req.user.employerProfile?.companyName || req.user.name || 'Employer';

    if (action === 'accept') {
      const claimed = await claimShiftSlotAtomically(
        job._id,
        Boolean(application.pairWork?.isPairApplication)
      );
      if (!claimed.ok) {
        return res.status(409).json({
          success: false,
          message: 'All worker spots for this shift are already filled or closed.',
        });
      }

      neg.hasCustomOffer = true;
      neg.agreedTerms = {
        pay: neg.proposedPay ?? job.dailyWage ?? null,
        payUnit: neg.payUnit || 'per_day',
        timeWindow: neg.proposedTimeWindow || '',
        startDate: neg.proposedStartDate || '',
        terms: neg.customTerms || '',
        agreedAt: new Date(),
      };
      neg.negotiationStatus = 'accepted';
      neg.lastUpdatedBy = 'employer';
      neg.declineReason = '';
      application.status = 'accepted';
      application.pipelineStage = 'hired';
      application.shiftHandshake = createInitialShiftHandshake();

      appendOfferHistory(neg, {
        actorRole: 'employer',
        actorId: req.user._id,
        proposedPay: neg.agreedTerms.pay,
        payUnit: neg.agreedTerms.payUnit,
        proposedTimeWindow: neg.agreedTerms.timeWindow,
        proposedStartDate: neg.agreedTerms.startDate,
        customTerms: neg.agreedTerms.terms,
        action: 'accepted',
      });

      await application.save();

      const snippet = formatOfferSnippet(neg);
      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: application.worker,
        senderUser: req.user,
        type: 'offer_accepted',
        message: `${empName} accepted your offer${snippet ? ` (${snippet})` : ''} for ${jobTitle}`.slice(0, 300),
        referenceId: application._id,
      }).catch((err) => console.error('Offer accept notification error:', err));

      return res.status(200).json({
        success: true,
        message: claimed.autoClosed
          ? `Offer accepted & terms locked! Headcount filled (${claimed.job.hiredCount}/${claimed.job.workersNeeded || 1}) — job closed.`
          : `Offer accepted & terms locked (${claimed.job.hiredCount}/${claimed.job.workersNeeded || 1} hired).`,
        data: sanitizeAppForViewer(application, 'employer'),
        autoClosed: claimed.autoClosed,
      });
    }

    if (action === 'counter') {
      const parsedOffer = parseOfferPayload(req.body, neg.payUnit || 'per_day');
      if (parsedOffer.error) {
        return res.status(400).json({ success: false, message: parsedOffer.error });
      }
      if (!parsedOffer.hasAnyTerm) {
        return res.status(400).json({
          success: false,
          message: 'Please specify at least one counter term (pay, timing, start date, or note).',
        });
      }

      neg.hasCustomOffer = true;
      neg.proposedPay = parsedOffer.proposedPay;
      neg.payUnit = parsedOffer.payUnit;
      neg.proposedTimeWindow = parsedOffer.proposedTimeWindow;
      neg.proposedStartDate = parsedOffer.proposedStartDate;
      neg.customTerms = parsedOffer.customTerms;
      neg.negotiationStatus = 'pending_applicant';
      neg.lastUpdatedBy = 'employer';
      neg.declineReason = '';

      appendOfferHistory(neg, {
        actorRole: 'employer',
        actorId: req.user._id,
        proposedPay: parsedOffer.proposedPay,
        payUnit: parsedOffer.payUnit,
        proposedTimeWindow: parsedOffer.proposedTimeWindow,
        proposedStartDate: parsedOffer.proposedStartDate,
        customTerms: parsedOffer.customTerms,
        action: 'countered',
      });

      await application.save();

      const snippet = formatOfferSnippet(parsedOffer);
      await createAndEmitNotification({
        io: req.app.get('io'),
        recipientId: application.worker,
        senderUser: req.user,
        type: 'offer_countered',
        message: `${empName} sent a counter-offer${snippet ? ` (${snippet})` : ''} for ${jobTitle}`.slice(0, 300),
        referenceId: application._id,
      }).catch((err) => console.error('Counter offer notification error:', err));

      return res.status(200).json({
        success: true,
        message: 'Counter-offer sent to applicant.',
        data: sanitizeAppForViewer(application, 'employer'),
      });
    }

    // action === 'decline'
    const reason =
      typeof req.body?.declineReason === 'string'
        ? req.body.declineReason.trim().slice(0, 300)
        : '';
    neg.hasCustomOffer = true;
    neg.negotiationStatus = 'declined';
    neg.lastUpdatedBy = 'employer';
    neg.declineReason = reason;
    if (req.body?.rejectApplication === true) {
      application.status = 'rejected';
      application.pipelineStage = 'rejected';
    }

    appendOfferHistory(neg, {
      actorRole: 'employer',
      actorId: req.user._id,
      proposedPay: neg.proposedPay ?? null,
      payUnit: neg.payUnit || 'per_day',
      proposedTimeWindow: neg.proposedTimeWindow || '',
      proposedStartDate: neg.proposedStartDate || '',
      customTerms: reason || neg.customTerms || '',
      action: 'declined',
    });

    await application.save();

    await createAndEmitNotification({
      io: req.app.get('io'),
      recipientId: application.worker,
      senderUser: req.user,
      type: 'offer_declined',
      message: `${empName} declined your custom offer for ${jobTitle}`.slice(0, 300),
      referenceId: application._id,
    }).catch((err) => console.error('Offer decline notification error:', err));

    return res.status(200).json({
      success: true,
      message: 'Custom offer declined.',
      data: sanitizeAppForViewer(application, 'employer'),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(' ') });
    }
    console.error('decideApplicationOffer Error:', error);
    res.status(500).json({ success: false, message: 'Server error processing offer decision.' });
  }
};

// =============================================================================
// @desc    Employer updates hiring pipeline stage / schedules interview
// @route   PATCH /api/applications/:id/pipeline
// @access  Private — Employer only (application owner)
// =============================================================================
const updateApplicationPipeline = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid application ID.' });
    }

    const allowedStages = [
      'shortlisted',
      'interview_scheduled',
      'offer_sent',
      'hired',
      'completed',
      'rejected',
    ];
    const stage = typeof req.body?.stage === 'string' ? req.body.stage.trim() : '';
    if (!allowedStages.includes(stage)) {
      return res.status(400).json({
        success: false,
        message: `stage must be one of: ${allowedStages.join(', ')}.`,
      });
    }

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }
    if (String(application.employer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this application pipeline.',
      });
    }
    if (application.status === 'cancelled_safety') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update pipeline for a safety-cancelled shift.',
      });
    }

    const job = await JobPost.findById(application.job);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Associated job not found.' });
    }

    const jobTitle = job.title || job.requiredSkill || 'Role';
    const empName = req.user.employerProfile?.companyName || req.user.name || 'Employer';
    let notifText = '';

    if (stage === 'shortlisted') {
      if (application.status === 'rejected' || application.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: `Cannot shortlist an application already marked '${application.status}'.`,
        });
      }
      application.pipelineStage = 'shortlisted';
      notifText = `${empName} shortlisted your application for "${jobTitle}".`;
    } else if (stage === 'interview_scheduled') {
      if (application.status === 'rejected' || application.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: `Cannot schedule an interview for an application already marked '${application.status}'.`,
        });
      }
      const rawDate = req.body?.scheduledAt;
      const parsedDate = rawDate ? new Date(rawDate) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid interview date and time.',
        });
      }
      const mode = INTERVIEW_MODES.includes(req.body?.mode) ? req.body.mode : 'online';
      const sanitizedLink = sanitizeHttpsUrl(req.body?.meetingLink || '');
      if (!sanitizedLink.ok) {
        return res.status(400).json({ success: false, message: sanitizedLink.error });
      }
      const notes =
        typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 500) : '';

      application.interviewDetails = {
        scheduledAt: parsedDate,
        mode,
        meetingLink: sanitizedLink.value,
        notes,
      };
      application.pipelineStage = 'interview_scheduled';
      notifText = `${empName} scheduled a ${mode.replace('_', ' ')} interview for "${jobTitle}".`;
    } else if (stage === 'offer_sent') {
      if (application.status === 'rejected' || application.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: `Cannot send offer for an application already marked '${application.status}'.`,
        });
      }
      application.pipelineStage = 'offer_sent';
      notifText = `${empName} moved your application for "${jobTitle}" to the Offer stage!`;
    } else if (stage === 'hired') {
      if (application.status === 'rejected' || application.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: `Cannot hire an application already marked '${application.status}'.`,
        });
      }
      if (application.status !== 'accepted') {
        const claimed = await claimShiftSlotAtomically(
          job._id,
          Boolean(application.pairWork?.isPairApplication)
        );
        if (!claimed.ok) {
          return res.status(409).json({
            success: false,
            message: 'All worker spots for this shift are already filled or closed.',
          });
        }
        application.status = 'accepted';
        if (!application.shiftHandshake?.startPin) {
          application.shiftHandshake = createInitialShiftHandshake();
        }
      }
      application.pipelineStage = 'hired';
      notifText = `${empName} confirmed your hire for "${jobTitle}"!`;
    } else if (stage === 'completed') {
      if (application.status !== 'accepted' && application.status !== 'completed') {
        return res.status(400).json({
          success: false,
          message: 'Only accepted applications can be marked completed.',
        });
      }
      const wasAccepted = application.status === 'accepted';
      application.status = 'completed';
      application.pipelineStage = 'completed';
      if (!application.completedAt) application.completedAt = new Date();
      const certRes = ensureApplicationCertificate(application, job, req.user);
      if (certRes.changed) {
        application.certificate = certRes.certificate;
      }
      if (wasAccepted) {
        await Promise.all([
          User.updateOne(
            { _id: application.worker },
            { $inc: { 'workerProfile.completedShiftsCount': 1 } }
          ),
          User.updateOne(
            { _id: application.employer },
            { $inc: { 'employerProfile.completedShiftsCount': 1 } }
          ),
          awardLoyaltyPoints({
            userId: application.worker,
            points: 40,
            reason: `Completed shift: ${jobTitle}`,
            eventKey: `shift_complete:${application._id}`,
          }),
          awardLoyaltyPoints({
            userId: application.employer,
            points: 25,
            reason: `Completed hiring shift: ${jobTitle}`,
            eventKey: `shift_complete:${application._id}`,
          }),
        ]);
      }
      notifText = `${empName} marked "${jobTitle}" completed — your certificate is ready!`;
    } else if (stage === 'rejected') {
      if (application.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: 'Completed applications cannot be rejected.',
        });
      }
      application.status = 'rejected';
      application.pipelineStage = 'rejected';
      notifText = `Update on your application for "${jobTitle}".`;
    }

    await application.save();

    const io = req.app.get('io');
    if (notifText) {
      await createAndEmitNotification({
        io,
        recipientId: application.worker,
        senderUser: req.user,
        type: 'pipeline_update',
        message: notifText.slice(0, 300),
        referenceId: String(application._id),
      }).catch(() => null);
    }

    const workerSafe = sanitizeAppForViewer(application, 'worker');
    if (io) {
      io.to(`user:${String(application.worker)}`).emit('application_pipeline_updated', {
        applicationId: String(application._id),
        pipelineStage: workerSafe.pipelineStage,
        status: workerSafe.status,
        interviewDetails: workerSafe.interviewDetails || null,
        certificate: workerSafe.certificate || null,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Pipeline updated to '${stage.replace('_', ' ')}'.`,
      data: sanitizeAppForViewer(application, 'employer'),
    });
  } catch (error) {
    console.error('updateApplicationPipeline Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating application pipeline.',
    });
  }
};

// =============================================================================
// @desc    Get structured completion certificate metadata for a completed application
// @route   GET /api/applications/:id/certificate
// @access  Private — Assigned worker/student, owning employer, or Admin
// =============================================================================
const getApplicationCertificate = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid application ID.' });
    }

    const application = await Application.findById(id)
      .populate('worker', 'name role city locationLabel')
      .populate('employer', 'name role employerProfile.companyName')
      .populate('job', 'title requiredSkill categoryGroup workMode workFormat city locationLabel');

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const viewerId = String(req.user._id);
    const workerId = String(application.worker?._id || application.worker);
    const employerId = String(application.employer?._id || application.employer);
    const isAllowed =
      req.user.role === 'admin' || viewerId === workerId || viewerId === employerId;

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this completion certificate.',
      });
    }

    const isCompleted =
      application.status === 'completed' ||
      application.pipelineStage === 'completed' ||
      Boolean(application.shiftHandshake?.endPinVerifiedAt);

    if (!isCompleted) {
      return res.status(400).json({
        success: false,
        message: 'Completion certificate is available once the shift or role is completed.',
      });
    }

    const certRes = ensureApplicationCertificate(
      application,
      application.job,
      application.employer
    );
    if (certRes.changed) {
      application.certificate = certRes.certificate;
      if (application.pipelineStage !== 'completed') {
        application.pipelineStage = 'completed';
      }
      await application.save();
    }

    const perfReview = await PerformanceReview.findOne({
      applicationId: application._id,
      revieweeId: application.worker?._id || application.worker,
    })
      .select('rating comment')
      .lean();

    const ratingVal =
      typeof perfReview?.rating === 'number'
        ? perfReview.rating
        : typeof application.employerRating?.overall === 'number'
          ? application.employerRating.overall
          : null;

    const pinVerifiedAttendance = Boolean(
      application.shiftHandshake?.startPinVerifiedAt &&
        application.shiftHandshake?.endPinVerifiedAt
    );

    const safeEmployerName = resolveCertificateEmployerName(application.employer);
    const jobDoc = application.job || {};
    const workerDoc = application.worker || {};

    return res.status(200).json({
      success: true,
      certificate: {
        certificateId: application.certificate.certificateId,
        issuedAt: application.certificate.issuedAt || application.completedAt || application.updatedAt,
        candidateName: workerDoc.name || 'JobMatch Member',
        candidateRole: workerDoc.role || 'worker',
        roleTitle:
          application.certificate.roleTitle || jobDoc.title || jobDoc.requiredSkill || 'Confirmed Role',
        category: jobDoc.categoryGroup || 'other',
        workMode: jobDoc.workMode || 'on_site',
        workFormat: jobDoc.workFormat || 'one_time',
        employerName: safeEmployerName,
        city: jobDoc.city || jobDoc.locationLabel || workerDoc.city || '',
        pinVerifiedAttendance,
        startPinVerifiedAt: application.shiftHandshake?.startPinVerifiedAt || null,
        endPinVerifiedAt: application.shiftHandshake?.endPinVerifiedAt || null,
        rating: ratingVal,
      },
    });
  } catch (error) {
    console.error('getApplicationCertificate Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error loading completion certificate.',
    });
  }
};

module.exports = {
  applyForJob,
  getEmployerApplications,
  getWorkerApplications,
  updateApplicationStatus,
  updateApplicantOffer,
  decideApplicationOffer,
  completeShiftApplication,
  rateWorkerForShift,
  rateEmployerForShift,
  updateApplicationPipeline,
  getApplicationCertificate,
};
