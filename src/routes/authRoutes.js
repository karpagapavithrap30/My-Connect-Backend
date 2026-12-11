const express = require('express');
const {
  login,
  getMe,
  logout,
  changePassword,
  getDemoUsers,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/login', login);
router.get('/demo-users', getDemoUsers);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);
router.patch('/change-password', protect, changePassword);

module.exports = router;
