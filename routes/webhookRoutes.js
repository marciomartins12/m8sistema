'use strict';

const express = require('express');
const WebhookController = require('../controllers/WebhookController');
const { webhookLimiter } = require('../middlewares/rateLimiters');

const router = express.Router();

router.post('/webhook/mercadopago', webhookLimiter, WebhookController.handle);

module.exports = router;
