const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  BRANCH_ADMIN: 'BRANCH_ADMIN',
  TEAM_LEADER: 'TEAM_LEADER',
  EMPLOYEE: 'EMPLOYEE',
};

const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.BRANCH_ADMIN]: 'Branch Admin',
  [ROLES.TEAM_LEADER]: 'Team Leader',
  [ROLES.EMPLOYEE]: 'Employee',
};

const PERMISSIONS = {
  ORG_MANAGE: 'org:manage',
  BRANCH_MANAGE: 'branch:manage',
  TELEPHONY_CONFIG: 'telephony:config',
  EMPLOYEE_MANAGE: 'employee:manage',
  TEAM_MANAGE: 'team:manage',
  LEAD_IMPORT: 'lead:import',
  LEAD_ASSIGN: 'lead:assign',
  LEAD_VIEW_ALL: 'lead:view_all',
  LEAD_VIEW_ASSIGNED: 'lead:view_assigned',
  CALL_MAKE: 'call:make',
  CALL_VIEW_BRANCH: 'call:view_branch',
  RECORDING_ACCESS: 'recording:access',
  ANALYTICS_VIEW: 'analytics:view',
  AUDIT_VIEW: 'audit:view',
  RBAC_MANAGE: 'rbac:manage',
};

const DEFAULT_ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: Object.values(PERMISSIONS),
  [ROLES.BRANCH_ADMIN]: [
    PERMISSIONS.EMPLOYEE_MANAGE,
    PERMISSIONS.TEAM_MANAGE,
    PERMISSIONS.LEAD_IMPORT,
    PERMISSIONS.LEAD_ASSIGN,
    PERMISSIONS.LEAD_VIEW_ALL,
    PERMISSIONS.CALL_VIEW_BRANCH,
    PERMISSIONS.RECORDING_ACCESS,
    PERMISSIONS.ANALYTICS_VIEW,
    PERMISSIONS.AUDIT_VIEW,
  ],
  [ROLES.TEAM_LEADER]: [
    PERMISSIONS.TEAM_MANAGE,
    PERMISSIONS.LEAD_ASSIGN,
    PERMISSIONS.LEAD_VIEW_ALL,
    PERMISSIONS.CALL_VIEW_BRANCH,
    PERMISSIONS.ANALYTICS_VIEW,
  ],
  [ROLES.EMPLOYEE]: [
    PERMISSIONS.LEAD_VIEW_ASSIGNED,
    PERMISSIONS.CALL_MAKE,
  ],
};

const getEffectivePermissions = (user) => {
  const base = DEFAULT_ROLE_PERMISSIONS[user.role] || [];
  const custom = Array.isArray(user.permissions) ? user.permissions : [];
  const merged = Array.from(new Set([...base, ...custom]));
  // Business rule: Employees can never access call recordings
  if (user.role === ROLES.EMPLOYEE) {
    return merged.filter((p) => p !== PERMISSIONS.RECORDING_ACCESS);
  }
  return merged;
};

module.exports = {
  ROLES,
  ROLE_LABELS,
  PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  getEffectivePermissions,
};
