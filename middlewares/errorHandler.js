'use strict';

const logger = require('../utils/logger');

function notFound(req, res) {
  res.status(404).render('erro', {
    title: 'Pagina nao encontrada',
    statusCode: 404,
    heading: 'Pagina nao encontrada',
    message: 'O endereco que voce tentou acessar nao existe.',
    backUrl: '/',
    backLabel: 'Voltar ao inicio',
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  logger.error('Erro nao tratado', { message: err.message, stack: err.stack });

  if (res.headersSent) return next(err);

  res.status(500).render('erro', {
    title: 'Erro interno',
    statusCode: 500,
    heading: 'Algo deu errado',
    message: 'Nao conseguimos processar sua solicitacao agora. Tente novamente em instantes.',
    backUrl: '/',
    backLabel: 'Voltar ao inicio',
  });
}

module.exports = { notFound, errorHandler };
