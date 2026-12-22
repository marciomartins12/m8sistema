'use strict';

const { MercadoPagoConfig, Payment } = require('mercadopago');
const config = require('../config/env');
const logger = require('../utils/logger');
const { addMinutes, toMercadoPagoISO } = require('../utils/date');

let client = null;

function getClient() {
  if (!config.mp.accessToken) {
    throw new Error('MP_ACCESS_TOKEN nao configurado. Defina a credencial no arquivo .env');
  }
  if (!client) {
    client = new MercadoPagoConfig({
      accessToken: config.mp.accessToken,
      options: { timeout: 15000 },
    });
  }
  return client;
}

/**
 * Cria uma cobranca PIX no Mercado Pago (Checkout Transparente / API de Pagamentos).
 * O QR Code e o codigo copia-e-cola sao retornados para renderizarmos na nossa pagina.
 */
async function createPixPayment({ amount, description, externalReference, payerEmail, cpf, expirationMinutes }) {
  const paymentApi = new Payment(getClient());

  const body = {
    transaction_amount: Number(Number(amount).toFixed(2)),
    description,
    payment_method_id: 'pix',
    external_reference: externalReference,
    notification_url: `${config.appUrl}/webhook/mercadopago`,
    date_of_expiration: toMercadoPagoISO(addMinutes(new Date(), expirationMinutes)),
    payer: {
      email: payerEmail,
      identification: { type: 'CPF', number: cpf },
    },
  };

  logger.debug('Criando pagamento PIX no Mercado Pago', { externalReference, amount });

  const result = await paymentApi.create({
    body,
    requestOptions: { idempotencyKey: externalReference },
  });

  return result;
}

async function getPayment(providerPaymentId) {
  const paymentApi = new Payment(getClient());
  return paymentApi.get({ id: providerPaymentId });
}

/**
 * O Mercado Pago devolve o QR Code como base64 puro, SEM o prefixo de data URI.
 * Sem o prefixo o navegador trata o valor como caminho de arquivo e a imagem
 * quebra. Tambem removemos qualquer caractere fora do alfabeto base64.
 */
const BASE64_IMAGE_PREFIX = 'data:image/png;base64,';

function toDataUriImage(base64) {
  if (!base64) return null;
  const value = String(base64).trim();
  if (value.startsWith('data:')) return value;
  const clean = value.replace(/[^A-Za-z0-9+/=]/g, '');
  if (!clean) return null;
  return BASE64_IMAGE_PREFIX + clean;
}

/**
 * Extrai do retorno do Mercado Pago apenas os campos que persistimos.
 */
function extractPixData(result) {
  const tx = (result && result.point_of_interaction && result.point_of_interaction.transaction_data) || {};
  return {
    providerPaymentId: result && result.id ? String(result.id) : null,
    status: result ? result.status : null,
    statusDetail: result ? result.status_detail : null,
    qrCode: tx.qr_code || null,
    qrCodeBase64: toDataUriImage(tx.qr_code_base64),
    ticketUrl: tx.ticket_url || null,
  };
}

/**
 * Traduz os status do Mercado Pago para os status internos do sistema.
 * approved/authorized -> paid | pending/in_process -> pending | resto -> failed/reversed
 */
function normalizeStatus(mpStatus) {
  switch (mpStatus) {
    case 'approved':
    case 'authorized':
      return 'approved';
    case 'pending':
    case 'in_process':
    case 'in_mediation':
      return 'pending';
    case 'rejected':
    case 'cancelled':
      return 'rejected';
    case 'refunded':
    case 'charged_back':
      return 'refunded';
    default:
      return 'pending';
  }
}

function isFinalStatus(status) {
  return ['approved', 'rejected', 'refunded'].includes(status);
}

module.exports = {
  createPixPayment,
  getPayment,
  extractPixData,
  toDataUriImage,
  normalizeStatus,
  isFinalStatus,
};
