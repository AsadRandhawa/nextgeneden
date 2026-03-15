const express = require('express');
const { deductNextGenCredits } = require('../middleware/creditBridge');
const router = express.Router();
const VideoController = require('../controllers/videoController');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Get available models and prompts
router.get('/models/video', VideoController.getVideoModels);
router.get('/models/llm', VideoController.getLLMModels);
router.get('/system-prompts', VideoController.getSystemPrompts);

// Service status and health check
router.get('/status', VideoController.getServiceStatus);

// System prompt management
router.post('/system-prompts', VideoController.createSystemPrompt);
router.put('/system-prompts/:id', VideoController.updateSystemPrompt);
router.post('/system-prompts/:id/duplicate', VideoController.duplicateSystemPrompt);
router.delete('/system-prompts/:id', VideoController.deleteSystemPrompt);
// Owner delete (non-admin) - must be owner and trials==0
router.delete('/system-prompts/:id/owner-delete', VideoController.deleteOwnSystemPrompt);

// System prompt rating and stats
router.post('/system-prompts/:id/rate', VideoController.rateSystemPrompt);
router.get('/system-prompts/:id/ratings', VideoController.getSystemPromptRatings);
router.get('/system-prompts/:id/usage-stats', VideoController.getSystemPromptUsageStats);
router.get('/system-prompts/version-history/:name', VideoController.getVersionHistory);

// Get available video models
router.get('/models/available', VideoController.getAvailableModels);

// Test fal.ai connection
router.get('/test-fal', VideoController.testFalConnection);

// Recent prompts
router.get('/recent-prompts', VideoController.getRecentPrompts);
router.delete('/recent-prompts', VideoController.clearRecentPrompts);
router.delete('/recent-prompts/:id', VideoController.deleteRecentPrompt);

// Prompt refinement
router.post('/refine-prompt', VideoController.refinePrompt);

// Generate prompt from image
router.post('/generate-image-prompt', VideoController.generateImagePrompt);

// Video generation
router.post('/generate', deductNextGenCredits, VideoController.generateVideo);

// User generations
router.get('/generations', VideoController.getUserGenerations);
router.get('/generations/:id', VideoController.getGeneration);
router.get('/generations/progress/:generationId', VideoController.getGenerationProgress);
router.put('/generations/:id', VideoController.updateGeneration);
router.delete('/generations/:id', VideoController.deleteGeneration);
router.post('/system-prompts/:systemPromptId/track-usage', VideoController.trackSystemPromptUsage);
router.get('/generations/:id/download', VideoController.downloadVideo);

module.exports = router;
