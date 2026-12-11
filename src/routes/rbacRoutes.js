const express = require('express');
const { getPermissionsMatrix, getAuditLogs } = require('../controllers/rbacController');
const { ROLES } = require('../constants/roles');
const { protect, authorize, enforceBranchIsolation } = require('../middleware/auth');

const router = express.Router();

router.get('/permissions', protect, getPermissionsMatrix);
router.get(
  '/audit-logs',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN),
  enforceBranchIsolation,
  getAuditLogs
);

module.exports = router;
