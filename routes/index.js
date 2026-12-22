'use strict';

const express = require('express');
const publicRoutes = require('./publicRoutes');
const paymentRoutes = require('./paymentRoutes');
const downloadRoutes = require('./downloadRoutes');
const webhookRoutes = require('./webhookRoutes');

const router = express.Router();

router.use('/', publicRoutes);
router.use('/', paymentRoutes);
router.use('/', downloadRoutes);
router.use('/', webhookRoutes);

module.exports = router;
