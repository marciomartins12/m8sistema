'use strict';

const WebhookService = require('../services/WebhookService');
const PaymentService = require('../services/PaymentService');
const MercadoPagoService = require('../services/MercadoPagoService');
const logger = require('../utils/logger');

/**
 * POST /webhook/mercadopago
 *
 * Fluxo: valida a assinatura -> responde 200 rapido (exigencia do Mercado Pago)
 * -> processa a notificacao em background.
 * O polling da pagina de pagamento serve como fallback caso algo falhe aqui.
 */
async function handle(req, res) {
  if (!WebhookService.isValidSignature(req)) {
    logger.warn('Webhook com assinatura invalida rejeitado', { ip: req.ip });
    return res.status(401).json({ ok: false });
  }

  res.status(200).json({ ok: true });

  const type = (req.body && req.body.type) || req.query.type || req.query.topic;
  if (type && type !== 'payment') return;

  const paymentId = WebhookService.extractPaymentId(req);
  if (!paymentId) return;

  setImmediate(async () => {
    try {
      const remote = await MercadoPagoService.getPayment(paymentId);
      await PaymentService.applyWebhookPayment(remote);
    } catch (err) {
      logger.error('Falha ao processar webhook', { paymentId, error: err.message });
    }
  });
}

module.exports = { handle };
