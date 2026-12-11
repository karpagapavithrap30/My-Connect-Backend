const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Branch = require('../models/Branch');
const { ROLES, ROLE_LABELS, getEffectivePermissions } = require('../constants/roles');
const { logAudit } = require('../utils/auditLogger');

const signToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      branchId: user.branchId?._id || user.branchId || null,
      organizationId: user.organizationId?._id || user.organizationId,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
};

const formatUserResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  roleLabel: ROLE_LABELS[user.role],
  extension: user.extension || null,
  organization: user.organizationId,
  branch: user.branchId || null,
  department: user.departmentId || null,
  team: user.teamId || null,
  permissions: getEffectivePermissions(user),
  isActive: user.isActive,
  lastLoginAt: user.lastLoginAt,
});

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .populate('organizationId', 'name code isActive')
      .populate('branchId', 'name code city extensionPrefix isActive')
      .populate('departmentId', 'name code')
      .populate('teamId', 'name');

    if (!user || !(await user.comparePassword(password))) {
      await logAudit({
        req,
        actor: user || { email },
        action: 'USER_LOGIN_FAILED',
        resource: 'Auth',
        status: 'FAILURE',
        details: { email },
      });
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'User account is inactive' });
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user);

    await logAudit({
      req,
      actor: user,
      action: 'USER_LOGIN',
      resource: 'Auth',
      resourceId: user._id,
      details: { role: user.role },
    });

    res.json({
      success: true,
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

const getRegistrationOptions = async (_req, res, next) => {
  try {
    const organization = await Organization.findOne({ code: 'MYCONN', isActive: true }).select('_id');
    if (!organization) {
      return res.status(503).json({
        success: false,
        message: 'Registration is unavailable because the organization has not been set up.',
      });
    }

    const branches = await Branch.find({
      organizationId: organization._id,
      isActive: true,
    })
      .select('_id name code city')
      .sort({ name: 1 });

    if (branches.length === 0) {
      return res.status(503).json({
        success: false,
        message: 'Registration is unavailable because there are no active branches.',
      });
    }

    res.json({
      success: true,
      branches: branches.map(({ _id, name, code, city }) => ({ _id, name, code, city })),
    });
  } catch (error) {
    next(error);
  }
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, branchId } = req.body || {};
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedPhone = typeof phone === 'string' ? phone.trim() : '';

    if (!normalizedName || !normalizedEmail || !password || !branchId) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and branch are required.',
      });
    }
    if (phone !== undefined && phone !== null && typeof phone !== 'string') {
      return res.status(400).json({ success: false, message: 'Phone number must be text.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
      });
    }
    if (normalizedPhone) {
      if (!/^\d{10}$/.test(normalizedPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Enter a valid 10-digit mobile number.',
        });
      }
    }
    if (!mongoose.isValidObjectId(branchId)) {
      return res.status(400).json({ success: false, message: 'Select a valid branch.' });
    }

    const organization = await Organization.findOne({ code: 'MYCONN', isActive: true });
    if (!organization) {
      return res.status(503).json({
        success: false,
        message: 'Registration is unavailable because the organization has not been set up.',
      });
    }

    const branch = await Branch.findOne({
      _id: branchId,
      organizationId: organization._id,
      isActive: true,
    });
    if (!branch) {
      return res.status(400).json({ success: false, message: 'Select an active branch.' });
    }

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      organizationId: organization._id,
      branchId: branch._id,
      name: normalizedName,
      email: normalizedEmail,
      password,
      phone: normalizedPhone,
      role: ROLES.EMPLOYEE,
    });

    await user.populate([
      { path: 'organizationId', select: 'name code isActive' },
      { path: 'branchId', select: 'name code city extensionPrefix isActive' },
    ]);

    const token = signToken(user);
    await logAudit({
      req,
      actor: user,
      action: 'USER_REGISTERED',
      resource: 'User',
      resourceId: user._id,
    });

    res.status(201).json({
      success: true,
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    next(error);
  }
};

const getMe = async (req, res) => {
  res.json({
    success: true,
    user: formatUserResponse(req.user),
  });
};

const logout = async (req, res, next) => {
  try {
    await logAudit({
      req,
      action: 'USER_LOGOUT',
      resource: 'Auth',
      resourceId: req.user._id,
    });
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    await logAudit({
      req,
      action: 'PASSWORD_CHANGED',
      resource: 'User',
      resourceId: user._id,
    });

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    next(error);
  }
};

const getDemoUsers = async (_req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ success: false, message: 'Not available in production' });
    }

    const demoEmails = [
      'superadmin@myconnect.io',
      'branch.mumbai@myconnect.io',
      'tl.mumbai@myconnect.io',
      'emp.aarav@myconnect.io',
    ];

    const users = await User.find({ email: { $in: demoEmails } })
      .populate('branchId', 'name code city')
      .select('name email role extension branchId');

    res.json({
      success: true,
      demoPassword: 'Password@123',
      users: users.map((u) => ({
        name: u.name,
        email: u.email,
        role: u.role,
        roleLabel: ROLE_LABELS[u.role],
        extension: u.extension || 'N/A',
        branchName: u.branchId ? `${u.branchId.name} (${u.branchId.code})` : 'All Branches (HQ)',
      })),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  getRegistrationOptions,
  register,
  getMe,
  logout,
  changePassword,
  getDemoUsers,
};
