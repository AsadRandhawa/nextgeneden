const express = require('express');
const router = express.Router();
const DataExportController = require('../controllers/dataExportController');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Get export data with filters
router.post('/data', DataExportController.getExportData);

// Get available filter options
router.get('/filter-options', DataExportController.getFilterOptions);

// Export data as CSV
router.post('/export/csv', DataExportController.exportCSV);

// Export data as PDF
router.post('/export/pdf', DataExportController.exportPDF);

// Debug endpoint to check flagged content
router.get('/debug/flagged', DataExportController.debugFlaggedContent);

// Debug endpoint to check rating content
router.get('/debug/ratings', DataExportController.debugRatingContent);

module.exports = router;
