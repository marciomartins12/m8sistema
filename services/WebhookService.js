'use strict';

const crypto = require('crypto');
const config = require('../config/env');
const logger = require('../utils/logger');

/**
 * Valida a assinatura HMAC enviada pelo Mercado Pago no header "x-signature".
 * Manifest: id:<data.id>;request-id:<x-request-id>;ts:<ts>;
 * Doc: https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
 */
function isValidSignature(req) {
  const secret = config.mp.webhookSecret;

  if (!secret) {
    logger.warn('MP_WEBHOOK_SECRET nao configurado: validacao de assinatura do webhook ignorada.');
    return true;
  }

  const xSignature = req.headers['x-signature'];
  const xRequestId = req.headers['x-request-id'];
  if (!xSignature) return false;

  const parts = {};
  String(xSignature)
    .split(',')
    .forEach((chunk) => {
      const [key, value] = chunk.split('=');
      if (key && value) parts[key.trim()] = value.trim();
    });

  const { ts, v1 } = parts;
  if (!ts || !v1) return false;

  const dataId = String((req.query['data.id'] || (req.body && req.body.data && req.body.data.id) || '')).toLowerCase();
  const manifest = `id:${dataId};request-id:${xRequestId || ''};ts:${ts};`;

  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const expectedBuffer = Buffer.from(expected, 'utf8');
  const receivedBuffer = Buffer.from(v1, 'utf8');
  if (expectedBuffer.length !== receivedBuffer.length) return false;

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

/**
 * Extrai o id do pagamento da notificacao, aceitando os formatos
 * antigo (query/body) e o novo (data.id).
 */
function extractPaymentId(req) {
  const fromQuery = req.query['data.id'] || req.query.id;
  const fromBody = req.body && req.body.data && req.body.data.id;
  const value = fromQuery || fromBody;
  if (value === undefined || value === null || value === '') return null;
  return String(value);
}

module.exports = { isValidSignature, extractPaymentId };
