const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { handleAvatarUpload } = require('../middleware/uploadMiddleware');
const User = require('../models/User');
const { serializeUser } = require('../utils/profileHelpers');
const {
  uploadBufferToCloudinary,
  deleteFromCloudinaryByUrl,
} = require('../utils/cloudinary');

// =============================================================================
// @desc    Upload or replace the authenticated user's profile picture (avatar)
// @route   POST /api/users/avatar
// @access  Private — Any authenticated user (Worker, Employer, Student, Admin)
// =============================================================================
router.post('/avatar', protect, handleAvatarUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid JPG, PNG, or WebP image (max 3 MB).',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'jobmatch/avatars',
      resourceType: 'image',
    });

    const previousAvatarUrl = user.avatarUrl;
    user.avatarUrl = uploaded.secureUrl;
    await user.save();

    if (previousAvatarUrl && previousAvatarUrl !== uploaded.secureUrl) {
      deleteFromCloudinaryByUrl(previousAvatarUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Profile photo updated successfully!',
      avatarUrl: user.avatarUrl,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('uploadAvatar Error:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: statusCode === 503 ? error.message : 'Server error uploading profile photo.',
    });
  }
});

// =============================================================================
// @desc    Remove the authenticated user's profile picture (revert to initials)
// @route   DELETE /api/users/avatar
// @access  Private — Any authenticated user
// =============================================================================
router.delete('/avatar', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    const previousAvatarUrl = user.avatarUrl;
    user.avatarUrl = '';
    await user.save();

    if (previousAvatarUrl) {
      deleteFromCloudinaryByUrl(previousAvatarUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Profile photo removed.',
      avatarUrl: '',
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('deleteAvatar Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error removing profile photo.',
    });
  }
});

module.exports = router;
