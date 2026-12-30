'use strict';

const router = require('express').Router();
const costController = require('../controllers/costController');

router.post('/calculate', costController.estimate);

module.exports = router;
