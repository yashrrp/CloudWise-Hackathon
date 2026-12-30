'use strict';

const router = require('express').Router();
const reportController = require('../controllers/reportController');
const { asyncHandler } = require('../middleware/asyncHandler');

// Specific routes first so that "export" is never treated as an :id.
router.get('/export', asyncHandler(reportController.exportAllReports));
router.get('/:id/export', asyncHandler(reportController.exportReport));
router.get('/', asyncHandler(reportController.listReports));
router.post('/', asyncHandler(reportController.createReport));
router.get('/:id', asyncHandler(reportController.getReport));
router.delete('/:id', asyncHandler(reportController.deleteReport));

module.exports = router;
