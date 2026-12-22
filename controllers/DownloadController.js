'use strict';

const config = require('../config/env');
const AccessCredit = require('../models/AccessCredit');
const DownloadService = require('../services/DownloadService');
const logger = require('../utils/logger');

/**
 * GET /download - pagina com o arquivo liberado (somente com credito disponivel).
 */
async function showDownload(req, res, next) {
  try {
    const customer = req.customer;

    const credit = await AccessCredit.findAvailableByCustomer(customer.id);
    if (!credit) {
      return res.redirect('/pagamento');
    }

    if (!DownloadService.fileExists()) {
      logger.error('Arquivo de download ausente ao exibir a pagina');
      return res.status(503).render('erro', {
        title: 'Arquivo indisponivel',
        layout: 'main',
        statusCode: 503,
        heading: 'Arquivo temporariamente indisponivel',
        message: 'O arquivo ainda nao foi configurado no servidor. Seu acesso permanece liberado, tente novamente mais tarde.',
        backUrl: '/download',
        backLabel: 'Tentar novamente',
      });
    }

    return res.render('download', {
      title: 'Seu download',
      layout: 'main',
      fileName: config.download.fileName,
      fileSize: DownloadService.fileSize(),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /download/arquivo - entrega o arquivo e consome o credito.
 *
 * O credito e consumido ANTES do envio comecar: no instante em que o download
 * inicia, o CPF deixa de ter acesso ate um novo pagamento.
 * Se o arquivo nao existir, o credito NAO e consumido.
 */
async function downloadFile(req, res, next) {
  try {
    const customer = req.customer;

    const result = await DownloadService.prepareDownload(customer.id);

    if (!result.ok) {
      if (result.reason === 'no_credit') {
        return res.redirect('/pagamento');
      }
      return res.status(503).render('erro', {
        title: 'Arquivo indisponivel',
        layout: 'main',
        statusCode: 503,
        heading: 'Arquivo temporariamente indisponivel',
        message: 'O arquivo nao esta disponivel no servidor. Seu acesso continua liberado.',
        backUrl: '/download',
        backLabel: 'Tentar novamente',
      });
    }

    await DownloadService.logDownload({
      customerId: customer.id,
      creditId: result.credit.id,
      ip: req.ip,
      userAgent: (req.headers['user-agent'] || '').slice(0, 255),
    });

    logger.info('Download liberado', { customerId: customer.id, creditId: result.credit.id });

    return res.download(result.filePath, config.download.fileName, (err) => {
      if (err) {
        // Cabecalhos ja enviados: apenas registra. O credito permanece consumido.
        logger.warn('Falha ao enviar o arquivo', { error: err.message, customerId: customer.id });
        if (!res.headersSent) next(err);
      }
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { showDownload, downloadFile };
