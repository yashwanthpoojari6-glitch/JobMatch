const Application = require('../models/Application');
const JobPost = require('../models/JobPost');
const User = require('../models/User');
const { computePerformanceScorecard } = require('../utils/scorecardEngine');
const { uploadBufferToCloudinary } = require('../utils/cloudinary');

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
    });

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully.',
      data: application,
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
        'name phone avatarUrl role resumeUrl resumeFileName resumeUpdatedAt workerProfile studentProfile'
      )
      .populate('job', 'requiredSkill dailyWage title status workersNeeded hiredCount')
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

    const enrichedApplications = applications.map((app) => {
      if (!app.worker) return app;
      const sc = computePerformanceScorecard(
        app.worker,
        appsByWorker[String(app.worker._id)] || []
      );
      return {
        ...app,
        performanceScore: sc ? sc.overallScore : 0,
        performanceTier: sc ? sc.tier : 'Rising',
        worker: {
          ...app.worker,
          performanceScore: sc ? sc.overallScore : 0,
          performanceTier: sc ? sc.tier : 'Rising',
        },
      };
    });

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
    await application.save();

    // ── Multi-Worker Headcount & Auto-Close Logic ─────────────────────────────
    let autoClosed = false;
    let currentHired = 0;
    let targetNeeded = 1;

    if (status === 'accepted') {
      const job = await JobPost.findById(application.job);
      if (job) {
        job.hiredCount = (job.hiredCount || 0) + 1;
        targetNeeded = job.workersNeeded || 1;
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
      data: application,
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
      .populate('job', 'title requiredSkill dailyWage status location workersNeeded hiredCount isUrgent')
      .populate('employer', 'name phone email employerProfile')
      .sort({ updatedAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      count: applications.length,
      data: applications,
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
    application.completedAt = new Date();
    await application.save();

    // Atomically increment completedShiftsCount on both worker and employer
    await Promise.all([
      User.updateOne({ _id: application.worker }, { $inc: { 'workerProfile.completedShiftsCount': 1 } }),
      User.updateOne({ _id: application.employer }, { $inc: { 'employerProfile.completedShiftsCount': 1 } }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Shift marked as completed! Both sides can now leave a verified rating.',
      application,
      data: application,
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
      application,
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
      application,
      employerStats: { timelyPaymentAvg, safeSiteAvg, averageRating, totalRatings },
    });
  } catch (error) {
    console.error('rateEmployerForShift Error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting employer rating.' });
  }
};

module.exports = {
  applyForJob,
  getEmployerApplications,
  getWorkerApplications,
  updateApplicationStatus,
  completeShiftApplication,
  rateWorkerForShift,
  rateEmployerForShift,
};
