'use strict';

const router = require('express').Router();
const advisorController = require('../controllers/advisorController');
const metaController = require('../controllers/metaController');

router.get('/rules', metaController.getAdvisorRules);
router.post('/service-model', advisorController.serviceModel);
router.post('/deployment-model', advisorController.deploymentModel);

module.exports = router;
