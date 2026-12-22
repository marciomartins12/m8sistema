'use strict';

const Customer = require('../models/Customer');
const cpfUtil = require('../utils/cpf');

/**
 * Carrega o cliente da sessao em req.customer / res.locals.customer.
 */
async function loadCustomer(req, res, next) {
  try {
    res.locals.customer = null;
    if (req.session && req.session.customerId) {
      const customer = await Customer.findById(req.session.customerId);
      if (customer) {
        req.customer = customer;
        res.locals.customer = {
          id: customer.id,
          cpfMasked: cpfUtil.mask(customer.cpf),
        };
      } else {
        delete req.session.customerId;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Bloqueia rotas que exigem cliente identificado.
 */
function requireCustomer(req, res, next) {
  if (!req.customer) {
    return res.redirect('/?aviso=identifique-se');
  }
  return next();
}

module.exports = { loadCustomer, requireCustomer };
