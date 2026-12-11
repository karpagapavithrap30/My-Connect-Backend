const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ROLES, getEffectivePermissions } = require('../constants/roles');
const { logAudit } = require('../utils/auditLogger');

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authentication token required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id)
      .populate('organizationId', 'name code isActive')
      .populate('branchId', 'name code city extensionPrefix isActive')
      .populate('departmentId', 'name code')
      .populate('teamId', 'name');

    if (!user) {
      return res.status(401).json({ success: false, message: 'User no longer exists' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated. Contact administrator.' });
    }

    if (user.role !== ROLES.SUPER_ADMIN && user.branchId && user.branchId.isActive === false) {
      return res.status(403).json({ success: false, message: 'Assigned branch is inactive' });
    }

    req.user = user;
    req.userPermissions = getEffectivePermissions(user);
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired authentication token' });
  }
};

const authorize = (...allowedRoles) => {
  return async (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      await logAudit({
        req,
        action: 'RBAC_ROLE_DENIED',
        resource: req.originalUrl,
        status: 'DENIED',
        details: { requiredRoles: allowedRoles, actualRole: req.user?.role },
      });
      return res.status(403).json({
        success: false,
        message: 'Access denied: insufficient role privileges',
      });
    }
    next();
  };
};

const requirePermission = (permission) => {
  return async (req, res, next) => {
    if (!req.userPermissions || !req.userPermissions.includes(permission)) {
      await logAudit({
        req,
        action: 'RBAC_PERMISSION_DENIED',
        resource: req.originalUrl,
        status: 'DENIED',
        details: { requiredPermission: permission },
      });
      return res.status(403).json({
        success: false,
        message: `Access denied: missing permission (${permission})`,
      });
    }
    next();
  };
};

/**
 * Enforces branch-level data isolation in backend APIs.
 * - SUPER_ADMIN can access all branches or filter by ?branchId=...
 * - BRANCH_ADMIN, TEAM_LEADER, EMPLOYEE are strictly scoped to req.user.branchId
 */
const enforceBranchIsolation = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated' });
  }

  if (req.user.role === ROLES.SUPER_ADMIN) {
    const requestedBranch = req.params.branchId || req.query.branchId || req.body?.branchId;
    req.branchFilter = requestedBranch ? { branchId: requestedBranch } : {};
    return next();
  }

  const userBranchId = req.user.branchId?._id?.toString() || req.user.branchId?.toString();
  if (!userBranchId) {
    return res.status(403).json({ success: false, message: 'No branch assigned to user' });
  }

  const requestedBranch = req.params.branchId || req.query.branchId || req.body?.branchId;
  if (requestedBranch && String(requestedBranch) !== userBranchId) {
    await logAudit({
      req,
      action: 'BRANCH_ISOLATION_VIOLATION',
      resource: req.originalUrl,
      status: 'DENIED',
      details: { userBranchId, requestedBranch },
    });
    return res.status(403).json({
      success: false,
      message: 'Cross-branch access denied: branch isolation enforced',
    });
  }

  req.branchFilter = { branchId: userBranchId };
  next();
};

module.exports = {
  protect,
  authorize,
  requirePermission,
  enforceBranchIsolation,
};
