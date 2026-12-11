const AuditLog = require('../models/AuditLog');
const {
  ROLES,
  ROLE_LABELS,
  PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
} = require('../constants/roles');

const getPermissionsMatrix = async (req, res) => {
  const matrix = Object.values(ROLES).map((roleKey) => ({
    role: roleKey,
    label: ROLE_LABELS[roleKey],
    scope:
      roleKey === ROLES.SUPER_ADMIN
        ? 'Organization-wide (All Branches)'
        : roleKey === ROLES.BRANCH_ADMIN
        ? 'Single Branch Isolated'
        : roleKey === ROLES.TEAM_LEADER
        ? 'Assigned Team & Branch Isolated'
        : 'Personal Assigned Workspace (No Recordings)',
    permissions: DEFAULT_ROLE_PERMISSIONS[roleKey],
  }));

  res.json({
    success: true,
    allPermissions: Object.values(PERMISSIONS),
    currentUser: {
      role: req.user.role,
      roleLabel: ROLE_LABELS[req.user.role],
      branchId: req.user.branchId?._id || null,
      branchName: req.user.branchId?.name || 'All Branches',
      effectivePermissions: req.userPermissions,
    },
    matrix,
  });
};

const getAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);
    const { search, status } = req.query;

    const filter = { ...req.branchFilter };
    if (status) {
      filter.status = status;
    }
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ action: regex }, { resource: regex }, { actorEmail: regex }];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('branchId', 'name code')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPermissionsMatrix,
  getAuditLogs,
};
