const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const User = require('../models/User');
const { applyBasicFields, normalizePhone, INDIAN_MOBILE_REGEX, serializeUser } = require('../utils/profileHelpers');
const { EMPLOYER_HOUSEHOLD_TYPES } = require('../utils/tradeCategories');
const { isProfileCompleteForLoyalty, awardLoyaltyPoints } = require('../utils/loyaltyHelpers');

const COMPANY_SIZES = ['', '1-10', '11-50', '51-200', '201-1000', '1000+'];

// =============================================================================
// @desc    Update employer "My Profile" (contact info, organization details,
//          workplace address & GPS location)
// @route   PUT /api/employers/profile
// @access  Private — Employer only
// =============================================================================
router.put('/profile', protect, authorize('employer'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'employer') {
      return res.status(404).json({ success: false, message: 'Employer account not found.' });
    }

    if (!user.employerProfile) user.employerProfile = {};

    const basicError = await applyBasicFields(user, req.body);
    if (basicError) {
      return res.status(400).json({ success: false, message: basicError });
    }

    // Accept fields either flat or nested inside `employerProfile`
    const src = { ...req.body, ...(req.body.employerProfile || {}) };
    const ep = user.employerProfile;
    const str = (v) => (v === undefined || v === null ? '' : String(v).trim());

    if (src.companyName !== undefined) ep.companyName = str(src.companyName);
    if (src.type !== undefined && ['individual', 'company'].includes(src.type)) ep.type = src.type;
    if (
      src.employerHouseholdType !== undefined &&
      EMPLOYER_HOUSEHOLD_TYPES.includes(src.employerHouseholdType)
    ) {
      ep.employerHouseholdType = src.employerHouseholdType;
    }
    if (src.industry !== undefined) ep.industry = str(src.industry);
    if (src.companySize !== undefined) {
      const size = str(src.companySize);
      if (!COMPANY_SIZES.includes(size)) {
        return res.status(400).json({ success: false, message: 'Invalid company size.' });
      }
      ep.companySize = size;
    }
    if (src.website !== undefined) {
      const site = str(src.website);
      if (site && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(site)) {
        return res.status(400).json({ success: false, message: 'Please enter a valid website URL.' });
      }
      ep.website = site;
    }
    if (src.address !== undefined) ep.address = str(src.address);
    if (src.description !== undefined) {
      const desc = str(src.description);
      if (desc.length > 1000) {
        return res.status(400).json({ success: false, message: 'Description cannot exceed 1000 characters.' });
      }
      ep.description = desc;
    }
    if (src.defaultContactPhone !== undefined) {
      const contact = normalizePhone(src.defaultContactPhone);
      if (contact && !INDIAN_MOBILE_REGEX.test(contact)) {
        return res.status(400).json({ success: false, message: 'Supervisor phone must be a valid 10-digit Indian mobile number.' });
      }
      ep.defaultContactPhone = contact;
    }
    // Auto-classify as company when a company name is set and type wasn't sent
    if (src.type === undefined && ep.companyName) ep.type = 'company';

    user.markModified('employerProfile');
    await user.save();

    if (isProfileCompleteForLoyalty(user)) {
      const award = await awardLoyaltyPoints({
        userId: user._id,
        points: 50,
        reason: 'Completed Employer Profile setup',
        eventKey: 'profile_complete',
      });
      if (award) {
        user.loyaltyPoints = award.loyaltyPoints;
        user.pointsHistory = award.pointsHistory;
      }
    }

    res.status(200).json({
      success: true,
      message: 'Employer profile updated successfully.',
      user: serializeUser(user),
      data: { employerProfile: user.employerProfile },
    });
  } catch (err) {
    console.error('updateEmployerProfile (employers route) error:', err);
    res.status(500).json({ success: false, message: 'Server error updating employer profile.' });
  }
});

module.exports = router;
