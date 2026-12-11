require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Organization = require('../models/Organization');
const Branch = require('../models/Branch');
const Department = require('../models/Department');
const Team = require('../models/Team');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { ROLES } = require('../constants/roles');

const DEMO_PASSWORD = 'Password@123';

const seedPhase1 = async () => {
  await connectDB();

  await Promise.all([
    AuditLog.deleteMany({}),
    User.deleteMany({}),
    Team.deleteMany({}),
    Department.deleteMany({}),
    Branch.deleteMany({}),
    Organization.deleteMany({}),
  ]);

  const org = await Organization.create({
    name: 'MY CONNECT Enterprise',
    code: 'MYCONN',
    domain: 'myconnect.io',
  });

  const branches = await Branch.insertMany([
    {
      organizationId: org._id,
      name: 'Mumbai HQ',
      code: 'MUM',
      city: 'Mumbai',
      state: 'Maharashtra',
      extensionPrefix: '10',
    },
    {
      organizationId: org._id,
      name: 'Bengaluru Tech Hub',
      code: 'BLR',
      city: 'Bengaluru',
      state: 'Karnataka',
      extensionPrefix: '20',
    },
    {
      organizationId: org._id,
      name: 'Delhi NCR Hub',
      code: 'DEL',
      city: 'Gurugram',
      state: 'Haryana',
      extensionPrefix: '30',
    },
  ]);

  const [mumbai, bengaluru, delhi] = branches;

  const departments = await Department.insertMany([
    { organizationId: org._id, branchId: mumbai._id, name: 'Enterprise Sales', code: 'SALES' },
    { organizationId: org._id, branchId: mumbai._id, name: 'Customer Success', code: 'CS' },
    { organizationId: org._id, branchId: bengaluru._id, name: 'SaaS Inside Sales', code: 'SAAS' },
    { organizationId: org._id, branchId: delhi._id, name: 'Channel Partnerships', code: 'PARTNER' },
  ]);

  const [mumSalesDept, , blrSalesDept, delSalesDept] = departments;

  const teams = await Team.insertMany([
    {
      organizationId: org._id,
      branchId: mumbai._id,
      departmentId: mumSalesDept._id,
      name: 'Mumbai Alpha Outbound',
    },
    {
      organizationId: org._id,
      branchId: bengaluru._id,
      departmentId: blrSalesDept._id,
      name: 'Bengaluru Cloud Desk',
    },
    {
      organizationId: org._id,
      branchId: delhi._id,
      departmentId: delSalesDept._id,
      name: 'NCR Enterprise Pod',
    },
  ]);

  const [mumTeam, blrTeam, delTeam] = teams;

  const superAdmin = await User.create({
    organizationId: org._id,
    name: 'Vikramaditya Rao',
    email: 'superadmin@myconnect.io',
    password: DEMO_PASSWORD,
    phone: '+91-9820010000',
    role: ROLES.SUPER_ADMIN,
  });

  const branchAdmins = await User.create([
    {
      organizationId: org._id,
      branchId: mumbai._id,
      departmentId: mumSalesDept._id,
      name: 'Priya Deshmukh',
      email: 'branch.mumbai@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9820010101',
      role: ROLES.BRANCH_ADMIN,
      extension: '1001',
    },
    {
      organizationId: org._id,
      branchId: bengaluru._id,
      departmentId: blrSalesDept._id,
      name: 'Karthik Nair',
      email: 'branch.bengaluru@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9845020101',
      role: ROLES.BRANCH_ADMIN,
      extension: '2001',
    },
    {
      organizationId: org._id,
      branchId: delhi._id,
      departmentId: delSalesDept._id,
      name: 'Neha Malhotra',
      email: 'branch.delhi@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9811030101',
      role: ROLES.BRANCH_ADMIN,
      extension: '3001',
    },
  ]);

  const teamLeaders = await User.create([
    {
      organizationId: org._id,
      branchId: mumbai._id,
      departmentId: mumSalesDept._id,
      teamId: mumTeam._id,
      name: 'Rohan Kulkarni',
      email: 'tl.mumbai@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9820010102',
      role: ROLES.TEAM_LEADER,
      extension: '1002',
    },
    {
      organizationId: org._id,
      branchId: bengaluru._id,
      departmentId: blrSalesDept._id,
      teamId: blrTeam._id,
      name: 'Sneha Reddy',
      email: 'tl.bengaluru@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9845020102',
      role: ROLES.TEAM_LEADER,
      extension: '2002',
    },
    {
      organizationId: org._id,
      branchId: delhi._id,
      departmentId: delSalesDept._id,
      teamId: delTeam._id,
      name: 'Siddharth Verma',
      email: 'tl.delhi@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9811030102',
      role: ROLES.TEAM_LEADER,
      extension: '3002',
    },
  ]);

  await Promise.all([
    Team.findByIdAndUpdate(mumTeam._id, { leaderId: teamLeaders[0]._id }),
    Team.findByIdAndUpdate(blrTeam._id, { leaderId: teamLeaders[1]._id }),
    Team.findByIdAndUpdate(delTeam._id, { leaderId: teamLeaders[2]._id }),
  ]);

  await User.create([
    {
      organizationId: org._id,
      branchId: mumbai._id,
      departmentId: mumSalesDept._id,
      teamId: mumTeam._id,
      name: 'Aarav Mehta',
      email: 'emp.aarav@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9820010103',
      role: ROLES.EMPLOYEE,
      extension: '1003',
    },
    {
      organizationId: org._id,
      branchId: mumbai._id,
      departmentId: mumSalesDept._id,
      teamId: mumTeam._id,
      name: 'Diya Joshi',
      email: 'emp.diya@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9820010104',
      role: ROLES.EMPLOYEE,
      extension: '1004',
    },
    {
      organizationId: org._id,
      branchId: bengaluru._id,
      departmentId: blrSalesDept._id,
      teamId: blrTeam._id,
      name: 'Ananya Iyer',
      email: 'emp.ananya@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9845020103',
      role: ROLES.EMPLOYEE,
      extension: '2003',
    },
    {
      organizationId: org._id,
      branchId: bengaluru._id,
      departmentId: blrSalesDept._id,
      teamId: blrTeam._id,
      name: 'Rahul Gowda',
      email: 'emp.rahul@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9845020104',
      role: ROLES.EMPLOYEE,
      extension: '2004',
    },
    {
      organizationId: org._id,
      branchId: delhi._id,
      departmentId: delSalesDept._id,
      teamId: delTeam._id,
      name: 'Kabir Kapoor',
      email: 'emp.kabir@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9811030103',
      role: ROLES.EMPLOYEE,
      extension: '3003',
    },
    {
      organizationId: org._id,
      branchId: delhi._id,
      departmentId: delSalesDept._id,
      teamId: delTeam._id,
      name: 'Meera Sharma',
      email: 'emp.meera@myconnect.io',
      password: DEMO_PASSWORD,
      phone: '+91-9811030104',
      role: ROLES.EMPLOYEE,
      extension: '3004',
    },
  ]);

  await AuditLog.insertMany([
    {
      organizationId: org._id,
      actorId: superAdmin._id,
      actorEmail: superAdmin.email,
      actorRole: superAdmin.role,
      action: 'ORG_INITIALIZED',
      resource: 'Organization',
      resourceId: org._id.toString(),
      status: 'SUCCESS',
      details: { branchesSeeded: 3 },
      ipAddress: '127.0.0.1',
    },
    {
      organizationId: org._id,
      branchId: mumbai._id,
      actorId: branchAdmins[0]._id,
      actorEmail: branchAdmins[0].email,
      actorRole: branchAdmins[0].role,
      action: 'BRANCH_RBAC_CONFIGURED',
      resource: 'Branch',
      resourceId: mumbai._id.toString(),
      status: 'SUCCESS',
      details: { branchCode: 'MUM' },
      ipAddress: '127.0.0.1',
    },
    {
      organizationId: org._id,
      branchId: bengaluru._id,
      actorId: branchAdmins[1]._id,
      actorEmail: branchAdmins[1].email,
      actorRole: branchAdmins[1].role,
      action: 'BRANCH_RBAC_CONFIGURED',
      resource: 'Branch',
      resourceId: bengaluru._id.toString(),
      status: 'SUCCESS',
      details: { branchCode: 'BLR' },
      ipAddress: '127.0.0.1',
    },
  ]);

  console.log('Phase 1 seed completed successfully.');
  console.log('Demo password for all seeded users:', DEMO_PASSWORD);
  await mongoose.connection.close();
};

seedPhase1().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
