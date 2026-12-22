'use strict';

const express = require('express');
const PaymentController = require('../controllers/PaymentController');
const { paymentLimiter } = require('../middlewares/rateLimiters');
const { requireCustomer } = require('../middlewares/auth');

const router = express.Router();

router.get('/pagamento', requireCustomer, paymentLimiter, PaymentController.showPayment);
router.get(
  '/pagamento/:reference/status',
  requireCustomer,
  paymentLimiter,
  PaymentController.paymentStatus
);

module.exports = router;
