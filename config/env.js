'use strict';

require('dotenv').config();

function required(name) {
  const value = process.env[name];
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(`Variavel de ambiente obrigatoria ausente: ${name}`);
  }
  return value;
}

function optional(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  return value;
}

function toBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function toInt(value, fallback) {
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

const env = optional('NODE_ENV', 'development');
const isProduction = env === 'production';

const config = {
  env,
  isProduction,
  port: toInt(optional('PORT', '3000'), 3000),
  appUrl: optional('APP_URL', `http://localhost:${optional('PORT', '3000')}`).replace(/\/+$/, ''),
  trustProxy: toBool(optional('TRUST_PROXY', '0'), false),
  cookieSecure: toBool(optional('COOKIE_SECURE', '0'), isProduction),
  sessionSecret: optional('SESSION_SECRET', 'dev-insecure-secret-change-me'),

  db: {
    host: optional('DB_HOST', '127.0.0.1'),
    port: toInt(optional('DB_PORT', '3306'), 3306),
    user: optional('DB_USER', 'root'),
    password: optional('DB_PASSWORD', ''),
    database: optional('DB_NAME', 'sistema_acesso'),
    connectionLimit: toInt(optional('DB_CONNECTION_LIMIT', '10'), 10),
  },

  mp: {
    accessToken: optional('MP_ACCESS_TOKEN', ''),
    webhookSecret: optional('MP_WEBHOOK_SECRET', ''),
    payerEmailTemplate: optional('MP_PAYER_EMAIL_TEMPLATE', '{cpf}@cliente-nao-informado.com.br'),
  },

  business: {
    price: Number(optional('PRICE', '25.00')),
    pixExpirationMinutes: toInt(optional('PIX_EXPIRATION_MINUTES', '30'), 30),
    productDescription: optional('PRODUCT_DESCRIPTION', 'Acesso ao sistema - download do arquivo'),
  },

  download: {
    filePath: optional('DOWNLOAD_FILE_PATH', 'storage/arquivo.zip'),
    fileName: optional('DOWNLOAD_FILE_NAME', 'arquivo.zip'),
  },
};

config.requirePaymentCredentials = () => {
  required('MP_ACCESS_TOKEN');
};

module.exports = config;
