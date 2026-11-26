const User = require('../models/User');
const JobPost = require('../models/JobPost');
const Application = require('../models/Application');

// =============================================================================
// @desc    Get aggregate platform statistics
// @route   GET /api/admin/stats
// @access  Private — Admin only
// =============================================================================
const getPlatformStats = async (req, res) => {
  try {
    // Run all count queries in parallel for performance
    const [totalWorkers, totalEmployers, totalStudents, totalActiveJobs, totalApplications] =
      await Promise.all([
        User.countDocuments({ role: 'worker' }),
        User.countDocuments({ role: 'employer' }),
        User.countDocuments({ role: 'student' }),
        JobPost.countDocuments({ status: 'open' }),
        Application.countDocuments(),
      ]);

    res.status(200).json({
      success: true,
      data: {
        totalWorkers,
        totalEmployers,
        totalStudents,
        totalActiveJobs,
        totalApplications,
      },
    });
  } catch (error) {
    console.error('GetPlatformStats Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching platform stats.' });
  }
};

// =============================================================================
// @desc    Moderate a user — activate or suspend their account
// @route   PATCH /api/admin/users/:id/status
// @access  Private — Admin only
//
// Body: { "status": "active" | "suspended" }
// =============================================================================
const moderateUser = async (req, res) => {
  try {
    const { status } = req.body;

    // ------ Validate status value -------------------------------------------
    const allowedStatuses = ['active', 'suspended'];
    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status is required and must be one of: ${allowedStatuses.join(', ')}.`,
      });
    }

    // ------ Find the user ---------------------------------------------------
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    // ------ Prevent admin from suspending themselves ------------------------
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own account status.',
      });
    }

    // ------ Prevent modifying other admins ----------------------------------
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot modify the status of another admin account.',
      });
    }

    // ------ Apply update ----------------------------------------------------
    user.status = status;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User '${user.name}' has been ${status === 'suspended' ? 'suspended' : 'activated'}.`,
      data: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        status: user.status,
      },
    });
  } catch (error) {
    console.error('ModerateUser Error:', error);
    res.status(500).json({ success: false, message: 'Server error moderating user.' });
  }
};

// =============================================================================
// @desc    Moderate a job — flag or unflag
// @route   PATCH /api/admin/jobs/:id/moderate
// @access  Private — Admin only
//
// Body: { "flagged": true | false, "flagReason": "optional reason" }
// =============================================================================
const moderateJob = async (req, res) => {
  try {
    const { flagged, flagReason } = req.body;

    // ------ Validate flagged value ------------------------------------------
    if (flagged === undefined || typeof flagged !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'flagged (boolean) is required.',
      });
    }

    // ------ Find the job ----------------------------------------------------
    const job = await JobPost.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    // ------ Apply update ----------------------------------------------------
    job.flagged = flagged;
    job.flagReason = flagged ? (flagReason || 'Flagged by admin') : '';
    await job.save();

    res.status(200).json({
      success: true,
      message: flagged
        ? 'Job has been flagged and hidden from listings.'
        : 'Job has been unflagged and is visible again.',
      data: {
        _id: job._id,
        requiredSkill: job.requiredSkill,
        status: job.status,
        flagged: job.flagged,
        flagReason: job.flagReason,
      },
    });
  } catch (error) {
    console.error('ModerateJob Error:', error);
    res.status(500).json({ success: false, message: 'Server error moderating job.' });
  }
};

// =============================================================================
// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private — Admin only
// =============================================================================
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    console.error('GetAllUsers Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching users.' });
  }
};

// =============================================================================
// @desc    Get all jobs
// @route   GET /api/admin/jobs
// @access  Private — Admin only
// =============================================================================
const getAllJobs = async (req, res) => {
  try {
    const jobs = await JobPost.find()
      .populate('employer', 'name phone employerProfile')
      .sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: jobs.length,
      data: jobs,
    });
  } catch (error) {
    console.error('GetAllJobs Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching jobs.' });
  }
};

// =============================================================================
// @desc    Permanently delete a user account and associated records
// @route   DELETE /api/admin/users/:id
// @access  Private — Admin only
// =============================================================================
const deleteUser = async (req, res) => {
  try {
    const targetUserId = req.params.id;

    // Prevent self-deletion
    if (targetUserId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own admin account.',
      });
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    // Prevent deleting another admin account
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot delete an admin account.',
      });
    }

    // Delete associated JobPosts and Applications
    const employerJobs = await JobPost.find({ employer: targetUserId }).select('_id');
    const jobIds = employerJobs.map((j) => j._id);

    await Application.deleteMany({
      $or: [
        { worker: targetUserId },
        { employer: targetUserId },
        { job: { $in: jobIds } },
      ],
    });

    await JobPost.deleteMany({ employer: targetUserId });
    await User.findByIdAndDelete(targetUserId);

    res.status(200).json({
      success: true,
      message: 'User account permanently deleted.',
    });
  } catch (error) {
    console.error('DeleteUser Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting user.' });
  }
};

// =============================================================================
// @desc    List workers who submitted ID proofs for admin verification
// @route   GET /api/admin/worker-verifications
// @access  Private — Admin only
// =============================================================================
const getWorkerVerifications = async (req, res) => {
  try {
    const statusFilter = req.query.status || 'pending';
    const query = { role: 'worker' };
    if (statusFilter === 'all') {
      query['workerProfile.idProof.status'] = { $in: ['pending', 'verified', 'rejected'] };
    } else if (['pending', 'verified', 'rejected'].includes(statusFilter)) {
      query['workerProfile.idProof.status'] = statusFilter;
    } else {
      query['workerProfile.idProof.status'] = 'pending';
    }

    const workers = await User.find(query)
      .select('name phone email locationLabel workerProfile createdAt')
      .sort({ 'workerProfile.idProof.submittedAt': -1 });

    const pendingCount = await User.countDocuments({
      role: 'worker',
      'workerProfile.idProof.status': 'pending',
    });

    res.status(200).json({
      success: true,
      count: workers.length,
      pendingCount,
      data: workers,
    });
  } catch (error) {
    console.error('getWorkerVerifications Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching worker ID verifications.' });
  }
};

// =============================================================================
// @desc    Approve or reject a worker's submitted ID proof
// @route   PATCH /api/admin/workers/:userId/verify-id
// @access  Private — Admin only
// =============================================================================
const verifyWorkerIdProof = async (req, res) => {
  try {
    const { action, rejectionReason } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: "action must be 'approve' or 'reject'." });
    }

    const user = await User.findById(req.params.userId);
    if (!user || user.role !== 'worker') {
      return res.status(404).json({ success: false, message: 'Worker account not found.' });
    }

    if (!user.workerProfile) user.workerProfile = {};
    if (!user.workerProfile.idProof) user.workerProfile.idProof = {};

    if (action === 'approve') {
      user.workerProfile.idProof.status = 'verified';
      user.workerProfile.idProof.verifiedAt = new Date();
      user.workerProfile.idProof.rejectionReason = '';
      user.workerProfile.isVerifiedWorker = true;
    } else {
      user.workerProfile.idProof.status = 'rejected';
      user.workerProfile.idProof.verifiedAt = null;
      user.workerProfile.idProof.rejectionReason =
        typeof rejectionReason === 'string' && rejectionReason.trim()
          ? rejectionReason.trim().slice(0, 200)
          : 'Document unclear — please re-upload.';
      user.workerProfile.isVerifiedWorker = false;
    }

    user.markModified('workerProfile');
    await user.save();

    res.status(200).json({
      success: true,
      message: action === 'approve' ? 'Worker ID approved — Verified Worker shield unlocked!' : 'Worker ID proof rejected.',
      user: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        workerProfile: user.workerProfile,
      },
    });
  } catch (error) {
    console.error('verifyWorkerIdProof Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating worker ID verification.' });
  }
};

module.exports = {
  getPlatformStats,
  moderateUser,
  moderateJob,
  getAllUsers,
  getAllJobs,
  deleteUser,
  getWorkerVerifications,
  verifyWorkerIdProof,
};

