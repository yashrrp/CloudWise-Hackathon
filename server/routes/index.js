'use strict';

const router = require('express').Router();
const metaController = require('../controllers/metaController');
const costController = require('../controllers/costController');
const parserController = require('../controllers/parserController');
const advisorRoutes = require('./advisor.routes');
const costRoutes = require('./cost.routes');
const scalingRoutes = require('./scaling.routes');
const reportsRoutes = require('./reports.routes');
const authRoutes = require('./auth.routes');

// Metadata
router.get('/rates', metaController.getRates);
router.get('/templates', metaController.getTemplates);

// Cost engine - POST /api/estimate is the endpoint required by the problem statement.
router.post('/estimate', costController.estimate);
router.use('/cost', costRoutes);

// Advisors
router.use('/advisor', advisorRoutes);

// Auto-scaling simulator
router.use('/scaling', scalingRoutes);

// Saved scenarios / reports
router.use('/reports', reportsRoutes);

// Auth (login / register / session check)
router.use('/auth', authRoutes);

// Plain-English workload parser
router.post('/workload/parse', parserController.parse);

module.exports = router;
