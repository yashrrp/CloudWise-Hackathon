'use strict';

const router = require('express').Router();
const scalingController = require('../controllers/scalingController');

router.post('/simulate', scalingController.simulate);

module.exports = router;
