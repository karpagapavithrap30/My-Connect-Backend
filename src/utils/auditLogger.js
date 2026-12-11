const AuditLog = require('../models/AuditLog');

const logAudit = async ({
  req,
  actor,
  action,
  resource,
  resourceId,
  branchId,
  organizationId,
  status = 'SUCCESS',
  details = {},
}) => {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      organizationId: organizationId || user?.organizationId?._id || user?.organizationId,
      branchId: branchId || user?.branchId?._id || user?.branchId || undefined,
      actorId: user?._id,
      actorEmail: user?.email,
      actorRole: user?.role,
      action,
      resource,
      resourceId: resourceId ? String(resourceId) : undefined,
      status,
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || 'unknown',
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

module.exports = { logAudit };
