const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const VideoController = require('../controllers/videoController');
const router = express.Router();

// Delegate to controller once router is mounted if you still need this file
router.delete('/video/system-prompts/:id/owner-delete', authenticateToken, VideoController.deleteOwnSystemPrompt);

module.exports = router;