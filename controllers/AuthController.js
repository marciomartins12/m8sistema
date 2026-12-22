'use strict';

const Customer = require('../models/Customer');
const AccessCredit = require('../models/AccessCredit');
const cpfUtil = require('../utils/cpf');
const logger = require('../utils/logger');

function renderHome(res, { error, cpfValue } = {}) {
  return res.render('home', {
    title: 'Identificacao',
    layout: 'main',
    error: error || null,
    cpfValue: cpfValue || '',
    price: res.app.locals.priceLabel,
  });
}

/**
 * GET / - formulario de CPF.
 */
function showHome(req, res) {
  if (req.customer) {
    return res.redirect('/inicio');
  }
  const aviso = req.query.aviso ? 'Informe seu CPF para continuar.' : null;
  return renderHome(res, { error: aviso });
}

/**
 * POST /identificar - valida o CPF, vincula a conta e direciona o fluxo.
 */
async function identify(req, res, next) {
  try {
    const raw = (req.body && req.body.cpf) || '';
    const cpf = cpfUtil.normalize(raw);

    if (!cpfUtil.isValid(cpf)) {
      return res.status(400).render('home', {
        title: 'Identificacao',
        layout: 'main',
        error: 'CPF invalido. Confira os numeros e tente novamente.',
        cpfValue: raw,
        price: res.app.locals.priceLabel,
      });
    }

    const customer = await Customer.findOrCreateByCpf(cpf);

    // Regenera a sessao para evitar fixacao de sessao.
    await new Promise((resolve, reject) => {
      req.session.regenerate((err) => (err ? reject(err) : resolve()));
    });

    req.session.customerId = customer.id;
    req.session.cpf = cpf;

    if (await AccessCredit.hasAvailable(customer.id)) {
      return res.redirect('/download');
    }
    return res.redirect('/pagamento');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /inicio - painel que direciona o cliente conforme o estado da conta.
 */
async function showStart(req, res, next) {
  try {
    if (!req.customer) return res.redirect('/');
    if (await AccessCredit.hasAvailable(req.customer.id)) {
      return res.redirect('/download');
    }
    return res.redirect('/pagamento');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /sair - encerra a sessao.
 */
function logout(req, res) {
  req.session.destroy((err) => {
    if (err) logger.warn('Falha ao destruir sessao', { error: err.message });
    res.clearCookie('sid');
    res.redirect('/');
  });
}

module.exports = { showHome, identify, showStart, logout };
