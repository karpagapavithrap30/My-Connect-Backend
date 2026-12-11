const express = require('express');
const {
  login,
  getRegistrationOptions,
  register,
  getMe,
  logout,
  changePassword,
  getDemoUsers,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/login', login);
router.get('/registration-options', getRegistrationOptions);
router.post('/register', register);
router.get('/demo-users', getDemoUsers);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);
router.patch('/change-password', protect, changePassword);

module.exports = router;
