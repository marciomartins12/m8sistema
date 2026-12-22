'use strict';

const AccessCredit = require('../models/AccessCredit');
const Payment = require('../models/Payment');
const PaymentService = require('../services/PaymentService');
const MercadoPagoService = require('../services/MercadoPagoService');
const config = require('../config/env');
const logger = require('../utils/logger');

/**
 * GET /pagamento - gera (ou reaproveita) a cobranca PIX e exibe o QR Code.
 */
async function showPayment(req, res, next) {
  try {
    const customer = req.customer;

    // Ja possui credito liberado? Vai direto para o download.
    if (await AccessCredit.hasAvailable(customer.id)) {
      return res.redirect('/download');
    }

    const { payment, created } = await PaymentService.getOrCreatePendingPayment(customer);
    let current = payment;

    // Se reaproveitamos uma cobranca, sincroniza o status para nao perder
    // pagamentos cujo webhook atrasou.
    if (!created) {
      try {
        current = (await PaymentService.syncPaymentStatus(payment)) || payment;
      } catch (err) {
        logger.warn('Falha ao sincronizar status do PIX pendente', { error: err.message });
      }

      if (current.status === 'approved') {
        return res.redirect('/download');
      }
      if (current.status !== 'pending') {
        // Cobranca anterior encerrada (rejeitada/estornada): gera uma nova.
        current = await PaymentService.createPixPaymentForCustomer(customer);
      }
    }

    return res.render('pagamento', {
      title: 'Pagamento via PIX',
      layout: 'main',
      payment: {
        reference: current.externalReference,
        amount: Number(current.amount).toFixed(2),
        qrCode: current.qrCode,
        // Normaliza tambem aqui para cobrancas antigas ja gravadas sem o prefixo.
        qrCodeBase64: MercadoPagoService.toDataUriImage(current.qrCodeBase64),
        ticketUrl: current.ticketUrl,
      },
      expirationMinutes: config.business.pixExpirationMinutes,
      price: Number(current.amount).toFixed(2),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /pagamento/:reference/status - usado pelo polling do front-end.
 */
async function paymentStatus(req, res, next) {
  try {
    const customer = req.customer;
    const reference = req.params.reference;

    let payment = await Payment.findByExternalReference(reference);
    if (!payment || payment.customerId !== customer.id) {
      return res.status(404).json({ status: 'unknown' });
    }

    if (payment.status === 'pending') {
      payment = (await PaymentService.syncPaymentStatus(payment)) || payment;
    } else if (payment.status === 'approved') {
      // Garante o credito mesmo se o webhook falhou.
      await AccessCredit.createIfNotExists(payment.customerId, payment.id);
    }

    const expired =
      payment.status === 'pending' && payment.expiresAt ? new Date(payment.expiresAt) < new Date() : false;

    return res.json({
      status: payment.status,
      paid: payment.status === 'approved',
      expired,
      redirect: payment.status === 'approved' ? '/download' : null,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { showPayment, paymentStatus };
