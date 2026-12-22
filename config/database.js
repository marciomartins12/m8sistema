'use strict';

const mysql = require('mysql2/promise');
const config = require('./env');

/**
 * Pool unico de conexoes MySQL usado pela aplicacao inteira.
 *
 * allowPublicKeyRetrieval: necessario no MySQL 8 com autenticacao
 * caching_sha2_password. Como a conexao e local (127.0.0.1), a troca da
 * chave publica ocorre dentro do proprio servidor, sem trafego exposto.
 */
const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: false,
  allowPublicKeyRetrieval: true,
});

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}

module.exports = { pool, testConnection };
