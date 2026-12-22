'use strict';

const config = require('../config/env');

function stamp() {
  return new Date().toISOString();
}

function write(level, message, meta) {
  const line = `[${stamp()}] [${level.toUpperCase()}] ${message}`;
  const payload = meta === undefined ? '' : ` ${safeJson(meta)}`;
  if (level === 'error') {
    console.error(line + payload);
  } else if (level === 'warn') {
    console.warn(line + payload);
  } else {
    console.log(line + payload);
  }
}

function safeJson(meta) {
  try {
    return JSON.stringify(meta);
  } catch (err) {
    return '[meta-invalido]';
  }
}

module.exports = {
  info: (msg, meta) => write('info', msg, meta),
  warn: (msg, meta) => write('warn', msg, meta),
  error: (msg, meta) => write('error', msg, meta),
  debug: (msg, meta) => {
    if (!config.isProduction) write('debug', msg, meta);
  },
};
