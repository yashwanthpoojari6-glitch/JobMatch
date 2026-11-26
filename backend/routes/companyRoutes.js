const express = require('express');
const router = express.Router();
const { searchCompanies } = require('../controllers/companyController');

// GET /api/companies/search?q=<query>&limit=<limit> — Search companies across local registry & Wikidata
router.get('/search', searchCompanies);

module.exports = router;
