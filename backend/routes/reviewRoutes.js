const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { hasActiveSafetyReport } = require('../utils/safetyHelpers');
const { canViewPrivateUser } = require('../utils/privacyHelpers');
const { createAndEmitNotification } = require('../utils/notificationHelpers');
const { awardLoyaltyPoints } = require('../utils/loyaltyHelpers');
const PerformanceReview = require('../models/PerformanceReview');
const PaymentDispute = require('../models/PaymentDispute');
const Application = require('../models/Application');
const UrgentShift = require('../models/UrgentShift');
const User = require('../models/User');

async function recomputePerformanceStats(userId) {
  const reviews = await PerformanceReview.find({ revieweeId: userId })
    .select('rating')
    .lean();
  const reviewCount = reviews.length;
  if (reviewCount === 0) {
    const empty = { avgRating: 0, reviewCount: 0 };
    await User.updateOne({ _id: userId }, { $set: { performanceStats: empty } });
    return empty;
  }
  const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const stats = {
    avgRating: Number((sum / reviewCount).toFixed(1)),
    reviewCount,
  };
  await User.updateOne({ _id: userId }, { $set: { performanceStats: stats } });
  return stats;
}

// =============================================================================
// @desc    Submit a two-way 5-star performance rating (with anti-retaliation lock)
// @route   POST /api/reviews
// @access  Private — Worker, Student, or Employer
// =============================================================================
router.post('/', protect, authorize('worker', 'student', 'employer'), async (req, res) => {
  try {
    const {
      revieweeId,
      applicationId = null,
      shiftId = null,
      rating,
      tags = [],
      comment = '',
    } = req.body;

    if (!revieweeId || !mongoose.Types.ObjectId.isValid(revieweeId)) {
      return res.status(400).json({ success: false, message: 'Valid revieweeId is required.' });
    }

    if (String(revieweeId) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot rate yourself.' });
    }

    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be an integer between 1 and 5.',
      });
    }

    const reviewee = await User.findById(revieweeId).select('role status name').lean();
    if (!reviewee || reviewee.status === 'suspended' || reviewee.role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'This user cannot be rated.',
      });
    }

    const cleanAppId = applicationId && mongoose.Types.ObjectId.isValid(applicationId) ? applicationId : null;
    const cleanShiftId = shiftId && mongoose.Types.ObjectId.isValid(shiftId) ? shiftId : null;
    if (!cleanAppId && !cleanShiftId) {
      return res.status(400).json({
        success: false,
        message: 'A confirmed applicationId or shiftId is required to submit a review.',
      });
    }

    const reviewerRole = req.user.role;
    const revieweeRole = reviewee.role;

    if (reviewerRole === 'employer' && !['worker', 'student'].includes(revieweeRole)) {
      return res.status(400).json({ success: false, message: 'Employers can rate workers and students.' });
    }
    if (['worker', 'student'].includes(reviewerRole) && revieweeRole !== 'employer') {
      return res.status(400).json({ success: false, message: 'Workers and students can rate employers.' });
    }

    // Verify confirmed engagement
    let verified = false;
    if (cleanAppId) {
      const appQuery =
        reviewerRole === 'employer'
          ? { _id: cleanAppId, employer: req.user._id, worker: revieweeId, status: { $in: ['accepted', 'completed'] } }
          : { _id: cleanAppId, worker: req.user._id, employer: revieweeId, status: { $in: ['accepted', 'completed'] } };
      verified = Boolean(await Application.exists(appQuery));
    } else if (cleanShiftId) {
      const shiftQuery =
        reviewerRole === 'employer'
          ? { _id: cleanShiftId, employerId: req.user._id, acceptedBy: revieweeId, status: { $in: ['accepted', 'completed'] } }
          : { _id: cleanShiftId, acceptedBy: req.user._id, employerId: revieweeId, status: { $in: ['accepted', 'completed'] } };
      verified = Boolean(await UrgentShift.exists(shiftQuery));
    }

    if (!verified) {
      return res.status(403).json({
        success: false,
        message: 'You can only rate after an accepted or completed job or shift.',
      });
    }

    // Anti-Retaliation Lock: block <4 star employer reviews when worker/student has open safety report or open dispute
    if (reviewerRole === 'employer' && numRating < 4) {
      const [activeSafety, activeDispute] = await Promise.all([
        hasActiveSafetyReport(revieweeId, req.user._id),
        PaymentDispute.exists({
          workerId: revieweeId,
          employerId: req.user._id,
          status: { $in: ['open', 'proof_submitted'] },
        }),
      ]);

      if (activeSafety || activeDispute) {
        return res.status(403).json({
          success: false,
          code: 'RETALIATION_LOCK',
          message: 'Ratings under 4 stars are temporarily paused while a safety report or payment dispute is under Admin review.',
        });
      }
    }

    const allowedTags =
      revieweeRole === 'employer'
        ? PerformanceReview.EMPLOYER_REVIEW_TAGS
        : PerformanceReview.WORKER_STUDENT_REVIEW_TAGS;
    const cleanTags = Array.isArray(tags)
      ? Array.from(new Set(tags.filter((t) => allowedTags.includes(t)))).slice(0, 6)
      : [];

    const review = await PerformanceReview.create({
      reviewerId: req.user._id,
      revieweeId,
      reviewerRole,
      revieweeRole,
      applicationId: cleanAppId,
      shiftId: cleanShiftId,
      rating: numRating,
      tags: cleanTags,
      comment: typeof comment === 'string' ? comment.trim().slice(0, 300) : '',
    });

    const stats = await recomputePerformanceStats(revieweeId);

    if (numRating >= 4) {
      const reviewPts = numRating === 5 ? 30 : 15;
      await awardLoyaltyPoints({
        userId: revieweeId,
        points: reviewPts,
        reason: `Received ${numRating}★ performance rating`,
        eventKey: `review_${numRating}star:${review._id}`,
      });
    }

    const io = req.app.get('io');
    const reviewerDisplayName =
      reviewerRole === 'employer'
        ? req.user.employerProfile?.companyName || req.user.name || 'Employer'
        : req.user.name || 'Member';

    await createAndEmitNotification({
      io,
      recipientId: revieweeId,
      senderUser: req.user,
      type: 'performance_review',
      message: `${reviewerDisplayName} rated you ${numRating}★ on JobMatch!`,
      referenceId: String(review._id),
    });

    return res.status(201).json({
      success: true,
      message: 'Performance rating submitted!',
      review,
      stats,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'You have already rated this engagement.',
      });
    }
    console.error('submit review error:', err);
    return res.status(500).json({ success: false, message: 'Server error submitting review.' });
  }
});

// =============================================================================
// @desc    Get aggregated performance stats + recent reviews for a user
// @route   GET /api/reviews/user/:userId
// @access  Private
// =============================================================================
router.get('/user/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const target = await User.findById(userId)
      .select('role isPrivate isPrivateAccount followers performanceStats status')
      .lean();

    if (!target || target.status === 'suspended') {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (target.role === 'admin') {
      return res.status(200).json({
        success: true,
        stats: { avgRating: 0, reviewCount: 0 },
        reviews: [],
      });
    }

    if (!canViewPrivateUser(req.user, target)) {
      return res.status(200).json({
        success: true,
        isLocked: true,
        stats: { avgRating: 0, reviewCount: 0 },
        reviews: [],
      });
    }

    const reviews = await PerformanceReview.find({ revieweeId: userId })
      .populate('reviewerId', 'name role avatarUrl employerProfile.companyName')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const safeReviews = reviews.map((r) => {
      const rev = r.reviewerId || {};
      return {
        ...r,
        reviewer:
          rev.role === 'admin'
            ? { _id: rev._id, name: 'Admin', role: 'admin', avatarUrl: '' }
            : {
                _id: rev._id,
                name:
                  rev.role === 'employer'
                    ? rev.employerProfile?.companyName || rev.name || 'Employer'
                    : rev.name || 'Member',
                role: rev.role,
                avatarUrl: rev.avatarUrl || '',
              },
        reviewerId: rev._id || r.reviewerId,
      };
    });

    return res.status(200).json({
      success: true,
      stats: {
        avgRating: Number(target.performanceStats?.avgRating || 0),
        reviewCount: Number(target.performanceStats?.reviewCount || 0),
      },
      reviews: safeReviews,
    });
  } catch (err) {
    console.error('get user reviews error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading reviews.' });
  }
});

// =============================================================================
// @desc    Get IDs of jobs/shifts the logged-in user has already rated
// @route   GET /api/reviews/my-given
// @access  Private
// =============================================================================
router.get('/my-given', protect, async (req, res) => {
  try {
    const reviews = await PerformanceReview.find({ reviewerId: req.user._id })
      .select('revieweeId applicationId shiftId rating tags comment createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const byApplicationId = {};
    const byShiftId = {};
    for (const r of reviews) {
      if (r.applicationId) byApplicationId[String(r.applicationId)] = r;
      if (r.shiftId) byShiftId[String(r.shiftId)] = r;
    }

    return res.status(200).json({
      success: true,
      reviews,
      byApplicationId,
      byShiftId,
    });
  } catch (err) {
    console.error('get my given reviews error:', err);
    return res.status(500).json({ success: false, message: 'Server error loading your reviews.' });
  }
});

module.exports = router;
