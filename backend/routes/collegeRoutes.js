const express = require('express');
const router = express.Router();
const { searchColleges, getCollegeStates } = require('../controllers/collegeController');

// GET /api/colleges/search?q=<query>&state=<state>&limit=25 (Public)
router.get('/search', searchColleges);

// GET /api/colleges/states (Public)
router.get('/states', getCollegeStates);

module.exports = router;
