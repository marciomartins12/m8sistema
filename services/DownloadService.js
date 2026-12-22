'use strict';

const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const logger = require('../utils/logger');
const AccessCredit = require('../models/AccessCredit');
const DownloadLog = require('../models/DownloadLog');

function resolveFilePath() {
  const configured = config.download.filePath;
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

function fileExists() {
  try {
    return fs.statSync(resolveFilePath()).isFile();
  } catch (err) {
    return false;
  }
}

function fileSize() {
  try {
    return fs.statSync(resolveFilePath()).size;
  } catch (err) {
    return 0;
  }
}

/**
 * Autoriza o download do cliente sem consumir o credito.
 *
 * Ordem importa: verificamos a existencia do arquivo ANTES de olhar o credito,
 * para nunca queimar o credito do cliente por um arquivo ausente no servidor.
 *
 * O credito so e queimado quando a entrega termina com sucesso (confirmDownload).
 * Assim, uma queda de conexao no meio de um arquivo grande nao custa o credito.
 *
 * @returns {{ok:true, credit:object, filePath:string} | {ok:false, reason:'no_credit'|'file_missing'}}
 */
async function prepareDownload(customerId) {
  if (!fileExists()) {
    logger.error('Arquivo de download nao encontrado', { path: resolveFilePath() });
    return { ok: false, reason: 'file_missing' };
  }

  const credit = await AccessCredit.findAvailableByCustomer(customerId);
  if (!credit) {
    return { ok: false, reason: 'no_credit' };
  }

  return { ok: true, credit, filePath: resolveFilePath() };
}

/**
 * Consome o credito depois que o arquivo foi entregue por completo.
 * Idempotente: devolve null se o credito ja tiver sido consumido.
 */
async function confirmDownload(customerId) {
  return AccessCredit.consumeOne(customerId);
}

async function logDownload({ customerId, creditId, ip, userAgent }) {
  try {
    await DownloadLog.create({ customerId, creditId, ip, userAgent });
  } catch (err) {
    logger.warn('Falha ao registrar log de download', { error: err.message });
  }
}

module.exports = {
  resolveFilePath,
  fileExists,
  fileSize,
  prepareDownload,
  confirmDownload,
  logDownload,
};
