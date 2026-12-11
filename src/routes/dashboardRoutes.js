const express = require('express');
const { getDashboardSummary } = require('../controllers/dashboardController');
const { protect, enforceBranchIsolation } = require('../middleware/auth');

const router = express.Router();

router.get('/summary', protect, enforceBranchIsolation, getDashboardSummary);

module.exports = router;
