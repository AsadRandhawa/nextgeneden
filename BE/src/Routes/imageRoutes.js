const express = require('express');
const { deductNextGenCredits } = require('../middleware/creditBridge');
const router = express.Router();
const multer = require('multer');
const ImageController = require('../controllers/imageController');
const { authenticateToken } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiter');

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

// Serve uploaded image (no authentication required for external API access)
router.get('/serve/:imageId', ImageController.serveImage);

// Apply authentication and rate limiting to all routes
router.use(authenticateToken);
router.use(apiLimiter);

// Get available models
router.get('/models', ImageController.getModels);

// Upload image
router.post('/upload', upload.single('image'), ImageController.uploadImage);

// Generate image
router.post('/generate', deductNextGenCredits, ImageController.generateImage);

// Describe image
router.post('/describe', ImageController.describeImage);

// Enhance prompt with image
router.post('/enhance-prompt', upload.single('image'), ImageController.enhancePromptWithImage);

// Get generation history
router.get('/history', ImageController.getHistory);

// Get specific prompt
router.get('/prompt/:id', ImageController.getPrompt);

// Delete prompt
router.delete('/prompt/:id', ImageController.deletePrompt);

// Regenerate image
router.post('/regenerate/:id', ImageController.regenerateImage);

module.exports = router;
