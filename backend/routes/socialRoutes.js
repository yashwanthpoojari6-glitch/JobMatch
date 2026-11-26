const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  searchPeople,
  toggleFollow,
  getFollowRequests,
  respondToFollowRequest,
  getUserNetwork,
  updateDmPrivacy,
  updateAccountPrivacy,
} = require('../controllers/socialController');

router.use(protect);

router.get('/search', searchPeople);
router.get('/follow-requests', getFollowRequests);
router.post('/follow-requests/:requesterId/respond', respondToFollowRequest);
router.patch('/account-privacy', updateAccountPrivacy);
router.patch('/dm-privacy', updateDmPrivacy);
router.post('/follow/:targetUserId', toggleFollow);
router.get('/:userId/network', getUserNetwork);

module.exports = router;
