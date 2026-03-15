const express = require('express');
const router = express.Router();
const { 
  verifyAccessCode, 
  getCurrentUser, 
  logout, 
  extendSession, 
  checkSessionStatus 
} = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');
const { apiLimiter , loginLimiter, store } = require('../middleware/rateLimiter');
router.post('/verify', loginLimiter, verifyAccessCode);
router.get('/me', apiLimiter, authenticateToken, getCurrentUser);
router.post('/logout', apiLimiter, authenticateToken, logout);
// New session management routes
router.post('/extend-session', apiLimiter, authenticateToken, extendSession);
router.get('/session-status', apiLimiter, authenticateToken, checkSessionStatus);

// Dev-only: reset rate limit for caller's IP
// router.post('/reset-rate-limit', async (req, res) => {
//   if (process.env.NODE_ENV === 'production') {
//     return res.status(403).json({ error: 'Not allowed in production' });
//   }
//   try {
//     await store.resetKey(req.ip);
//     return res.json({ success: true });
//   } catch (e) {
//     return res.status(500).json({ success: false, message: e.message });
//   }
// });

module.exports = router;