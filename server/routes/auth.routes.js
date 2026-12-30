'use strict';

const router = require('express').Router();
const { asyncHandler } = require('../middleware/asyncHandler');
const authController = require('../controllers/authController');

router.post('/login', asyncHandler(authController.login));
router.post('/register', asyncHandler(authController.register));
router.get('/me', asyncHandler(authController.me));

module.exports = router;
