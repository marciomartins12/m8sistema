'use strict';

const express = require('express');
const DownloadController = require('../controllers/DownloadController');
const { downloadLimiter } = require('../middlewares/rateLimiters');
const { requireCustomer } = require('../middlewares/auth');

const router = express.Router();

router.get('/download', requireCustomer, DownloadController.showDownload);
router.get('/download/arquivo', requireCustomer, downloadLimiter, DownloadController.downloadFile);

module.exports = router;
