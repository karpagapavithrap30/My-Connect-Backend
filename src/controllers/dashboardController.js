const Organization = require('../models/Organization');
const Branch = require('../models/Branch');
const Department = require('../models/Department');
const Team = require('../models/Team');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { ROLES } = require('../constants/roles');

const getDashboardSummary = async (req, res, next) => {
  try {
    const { role, organizationId, branchId, teamId, _id } = req.user;
    const branchScope = req.branchFilter || {};

    if (role === ROLES.SUPER_ADMIN) {
      const [org, branches, totalDepartments, totalTeams, totalUsers, usersByRole, recentAudits] =
        await Promise.all([
          Organization.findById(organizationId._id || organizationId),
          Branch.find(branchScope).sort({ name: 1 }),
          Department.countDocuments(branchScope),
          Team.countDocuments(branchScope),
          User.countDocuments(branchScope),
          User.aggregate([
            { $match: branchScope },
            { $group: { _id: '$role', count: { $sum: 1 } } },
          ]),
          AuditLog.find(branchScope)
            .sort({ createdAt: -1 })
            .limit(6)
            .select('action resource actorEmail actorRole status createdAt'),
        ]);

      const branchStats = await Promise.all(
        branches.map(async (b) => {
          const [employeeCount, teamCount] = await Promise.all([
            User.countDocuments({ branchId: b._id, isActive: true }),
            Team.countDocuments({ branchId: b._id, isActive: true }),
          ]);
          return {
            _id: b._id,
            name: b.name,
            code: b.code,
            city: b.city,
            extensionPrefix: b.extensionPrefix,
            isActive: b.isActive,
            employeeCount,
            teamCount,
          };
        })
      );

      return res.json({
        success: true,
        scope: 'ORGANIZATION',
        organization: org,
        stats: {
          totalBranches: branches.length,
          totalDepartments,
          totalTeams,
          totalUsers,
          usersByRole,
        },
        branches: branchStats,
        recentAudits,
      });
    }

    if (role === ROLES.BRANCH_ADMIN) {
      const scopedBranchId = branchId._id || branchId;
      const [branch, departments, teams, users, recentAudits] = await Promise.all([
        Branch.findById(scopedBranchId),
        Department.find({ branchId: scopedBranchId }).sort({ name: 1 }),
        Team.find({ branchId: scopedBranchId }).populate('leaderId', 'name email extension'),
        User.find({ branchId: scopedBranchId }).select('name email role extension isActive teamId'),
        AuditLog.find({ branchId: scopedBranchId })
          .sort({ createdAt: -1 })
          .limit(6)
          .select('action resource actorEmail actorRole status createdAt'),
      ]);

      return res.json({
        success: true,
        scope: 'BRANCH',
        branch,
        stats: {
          totalDepartments: departments.length,
          totalTeams: teams.length,
          totalEmployees: users.length,
          activeEmployees: users.filter((u) => u.isActive).length,
        },
        teams,
        users,
        recentAudits,
      });
    }

    if (role === ROLES.TEAM_LEADER) {
      const scopedBranchId = branchId._id || branchId;
      const scopedTeamId = teamId?._id || teamId;
      const [team, members] = await Promise.all([
        scopedTeamId ? Team.findOne({ _id: scopedTeamId, branchId: scopedBranchId }) : null,
        User.find({
          branchId: scopedBranchId,
          ...(scopedTeamId ? { teamId: scopedTeamId } : {}),
          role: ROLES.EMPLOYEE,
        }).select('name email extension isActive lastLoginAt'),
      ]);

      return res.json({
        success: true,
        scope: 'TEAM',
        branch: branchId,
        team,
        stats: {
          teamMembers: members.length,
          activeMembers: members.filter((m) => m.isActive).length,
        },
        members,
      });
    }

    // EMPLOYEE
    const self = await User.findById(_id)
      .populate('branchId', 'name code city extensionPrefix')
      .populate('departmentId', 'name code')
      .populate('teamId', 'name');

    return res.json({
      success: true,
      scope: 'PERSONAL',
      profile: self,
      stats: {
        extension: self.extension || 'Unassigned',
        branchCode: self.branchId?.code || 'N/A',
        teamName: self.teamId?.name || 'Unassigned',
        recordingAccess: false,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardSummary };
