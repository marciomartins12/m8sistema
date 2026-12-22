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
 * Confirma que a resposta entregou o arquivo inteiro, e nao apenas um trecho.
 *
 * res.download aceita requisições com cabecalho Range (retomada de download).
 * Nesse caso o status e 206 e o Content-Range indica o trecho enviado. Um trecho
 * nao representa a entrega do produto, entao o credito nao pode ser consumido.
 */
function isFullDelivery(res) {
  const contentRange = res.getHeader('Content-Range');
  if (!contentRange) return true; // resposta 200: arquivo completo

  const match = /-(\d+)\/(\d+)\s*$/.exec(String(contentRange));
  if (!match) return false;

  const end = Number(match[1]);
  const total = Number(match[2]);
  return total > 0 && end === total - 1;
}

/**
 * GET /download/arquivo - entrega o arquivo e consome o credito ao concluir.
 *
 * O credito e autorizado antes do envio, mas so consumido quando o arquivo
 * chega ao fim. Se a conexao cair no meio de um download grande, o CPF continua
 * com o acesso liberado para tentar de novo, sem pagar outra vez.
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

    logger.info('Download iniciado', { customerId: customer.id, creditId: result.credit.id });

    // Consome o credito uma unica vez, apenas apos a entrega completa.
    let settled = false;
    const finalize = async () => {
      if (settled) return;
      settled = true;

      if (!isFullDelivery(res)) {
        logger.info('Resposta parcial: credito preservado', {
          customerId: customer.id,
          status: res.statusCode,
        });
        return;
      }

      try {
        const credit = await DownloadService.confirmDownload(customer.id);
        if (!credit) return; // ja consumido por outra requisicao

        await DownloadService.logDownload({
          customerId: customer.id,
          creditId: credit.id,
          ip: req.ip,
          userAgent: (req.headers['user-agent'] || '').slice(0, 255),
        });

        logger.info('Download concluido, credito consumido', {
          customerId: customer.id,
          creditId: credit.id,
        });
      } catch (err) {
        logger.error('Falha ao consumir o credito apos o download', {
          error: err.message,
          customerId: customer.id,
        });
      }
    };

    // "finish" so dispara quando a resposta termina de ser enviada por completo.
    res.on('finish', finalize);

    return res.download(result.filePath, config.download.fileName, (err) => {
      if (err) {
        // Cliente cancelou ou a conexao caiu: o credito permanece disponivel.
        logger.warn('Download interrompido: credito preservado', {
          error: err.message,
          customerId: customer.id,
        });
        if (!res.headersSent) next(err);
        return;
      }
      finalize();
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { showDownload, downloadFile };
