'use strict';

const crypto = require('crypto');
const config = require('../config/env');
const logger = require('../utils/logger');
const Payment = require('../models/Payment');
const AccessCredit = require('../models/AccessCredit');
const MercadoPagoService = require('./MercadoPagoService');
const { addMinutes } = require('../utils/date');

function buildExternalReference(customerId) {
  const random = crypto.randomBytes(6).toString('hex');
  return `MP-${customerId}-${random}`;
}

function buildPayerEmail(cpf) {
  const email = config.mp.payerEmailTemplate.replace('{cpf}', cpf);
  if (!email.includes('@')) {
    throw new Error('MP_PAYER_EMAIL_TEMPLATE invalido: deve conter "@".');
  }
  return email;
}

/**
 * Cria uma nova cobranca PIX para o cliente no Mercado Pago e persiste o resultado.
 */
async function createPixPaymentForCustomer(customer) {
  const externalReference = buildExternalReference(customer.id);
  const payerEmail = buildPayerEmail(customer.cpf);

  const remote = await MercadoPagoService.createPixPayment({
    amount: config.business.price,
    description: config.business.productDescription,
    externalReference,
    payerEmail,
    cpf: customer.cpf,
    expirationMinutes: config.business.pixExpirationMinutes,
  });

  const data = MercadoPagoService.extractPixData(remote);

  const payment = await Payment.create({
    customerId: customer.id,
    providerPaymentId: data.providerPaymentId,
    externalReference,
    amount: config.business.price,
    status: MercadoPagoService.normalizeStatus(data.status),
    statusDetail: data.statusDetail,
    qrCode: data.qrCode,
    qrCodeBase64: data.qrCodeBase64,
    ticketUrl: data.ticketUrl,
    expiresInMinutes: config.business.pixExpirationMinutes,
    rawResponse: remote,
  });

  logger.info('Pagamento PIX criado', { paymentId: payment.id, externalReference });
  return payment;
}

/**
 * Retorna o PIX pendente reaproveitavel ou cria um novo.
 */
async function getOrCreatePendingPayment(customer) {
  const reusable = await Payment.findReusablePending(customer.id);
  if (reusable) {
    return { payment: reusable, created: false };
  }
  const payment = await createPixPaymentForCustomer(customer);
  return { payment, created: true };
}

/**
 * Consulta o Mercado Pago e sincroniza o status local.
 * Quando aprovado, garante a existencia do credito de download.
 */
async function syncPaymentStatus(payment) {
  if (!payment) return null;

  if (MercadoPagoService.isFinalStatus(payment.status)) {
    if (payment.status === 'approved') {
      await AccessCredit.createIfNotExists(payment.customerId, payment.id);
    }
    return payment;
  }

  if (!payment.providerPaymentId) return payment;

  const remote = await MercadoPagoService.getPayment(payment.providerPaymentId);
  const status = MercadoPagoService.normalizeStatus(remote.status);

  const updated = await Payment.updateProviderData(payment.id, {
    status,
    statusDetail: remote.status_detail || null,
    paidAt: status === 'approved' ? new Date() : null,
    rawResponse: remote,
  });

  if (status === 'approved') {
    await AccessCredit.createIfNotExists(updated.customerId, updated.id);
    logger.info('Pagamento aprovado', { paymentId: updated.id });
  }

  return updated;
}

/**
 * Aplica o resultado de um pagamento recebido por webhook.
 */
async function applyWebhookPayment(remotePayment) {
  const providerPaymentId = remotePayment && remotePayment.id ? String(remotePayment.id) : null;
  if (!providerPaymentId) return null;

  let payment = await Payment.findByProviderPaymentId(providerPaymentId);

  if (!payment && remotePayment.external_reference) {
    payment = await Payment.findByExternalReference(remotePayment.external_reference);
  }

  if (!payment) {
    logger.warn('Webhook recebido para pagamento desconhecido', { providerPaymentId });
    return null;
  }

  const status = MercadoPagoService.normalizeStatus(remotePayment.status);

  const updated = await Payment.updateProviderData(payment.id, {
    providerPaymentId,
    status,
    statusDetail: remotePayment.status_detail || null,
    paidAt: status === 'approved' ? new Date() : null,
    rawResponse: remotePayment,
  });

  if (status === 'approved') {
    await AccessCredit.createIfNotExists(updated.customerId, updated.id);
    logger.info('Credito liberado via webhook', { paymentId: updated.id, customerId: updated.customerId });
  }

  return updated;
}

module.exports = {
  createPixPaymentForCustomer,
  getOrCreatePendingPayment,
  syncPaymentStatus,
  applyWebhookPayment,
  buildExternalReference,
  buildPayerEmail,
};
