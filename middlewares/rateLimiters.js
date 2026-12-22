'use strict';

const rateLimit = require('express-rate-limit');

const jsonMessage = (message) => ({ message });

// Protege a identificacao por CPF contra tentativas em massa.
const identifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: jsonMessage('Muitas tentativas. Aguarde um instante e tente novamente.'),
});

// Protege a criacao de cobrancas PIX.
const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: jsonMessage('Muitas requisicoes. Aguarde um instante e tente novamente.'),
});

// Protege a rota de download.
const downloadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: jsonMessage('Muitas requisicoes de download. Aguarde um instante.'),
});

// Webhooks do Mercado Pago: limite generoso (nao pode bloquear notificacoes legitimas).
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => false,
});

module.exports = { identifyLimiter, paymentLimiter, downloadLimiter, webhookLimiter };
