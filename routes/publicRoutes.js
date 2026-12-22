'use strict';

const express = require('express');
const AuthController = require('../controllers/AuthController');
const { identifyLimiter } = require('../middlewares/rateLimiters');
const { requireCustomer } = require('../middlewares/auth');

const router = express.Router();

router.get('/', AuthController.showHome);
router.post('/identificar', identifyLimiter, AuthController.identify);
router.get('/inicio', requireCustomer, AuthController.showStart);
router.post('/sair', AuthController.logout);

module.exports = router;
