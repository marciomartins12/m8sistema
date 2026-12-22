'use strict';

const { pool } = require('../config/database');

const SELECT = `
  SELECT id, customer_id AS customerId, payment_id AS paymentId,
         status, used_at AS usedAt, created_at AS createdAt
  FROM access_credits`;

/**
 * Cria o credito de download de um pagamento aprovado.
 * Idempotente: a chave unica em payment_id garante 1 credito por pagamento
 * mesmo com webhooks duplicados ou concorrentes.
 */
async function createIfNotExists(customerId, paymentId) {
  await pool.query(
    `INSERT IGNORE INTO access_credits (customer_id, payment_id, status)
     VALUES (?, ?, 'available')`,
    [customerId, paymentId]
  );
  const [rows] = await pool.query(`${SELECT} WHERE payment_id = ? LIMIT 1`, [paymentId]);
  return rows[0] || null;
}

async function findAvailableByCustomer(customerId) {
  const [rows] = await pool.query(
    `${SELECT} WHERE customer_id = ? AND status = 'available'
     ORDER BY created_at ASC LIMIT 1`,
    [customerId]
  );
  return rows[0] || null;
}

async function hasAvailable(customerId) {
  const [rows] = await pool.query(
    `SELECT 1 AS ok FROM access_credits
     WHERE customer_id = ? AND status = 'available' LIMIT 1`,
    [customerId]
  );
  return rows.length > 0;
}

/**
 * Consome UM credito disponivel do cliente.
 *
 * Estrategia anti-corrida:
 *  1. seleciona o credito mais antigo disponivel;
 *  2. tenta marca-lo como "used" condicionado a ainda estar "available".
 * So quem conseguir affectedRows === 1 ganha o direito de baixar.
 * Requisicoes concorrentes recebem null.
 *
 * @returns {{ id:number }|null} o credito consumido ou null.
 */
async function consumeOne(customerId) {
  const available = await findAvailableByCustomer(customerId);
  if (!available) return null;

  const [result] = await pool.query(
    `UPDATE access_credits SET status = 'used', used_at = NOW()
     WHERE id = ? AND status = 'available'`,
    [available.id]
  );

  if (result.affectedRows !== 1) return null;
  return available;
}

module.exports = {
  createIfNotExists,
  findAvailableByCustomer,
  hasAvailable,
  consumeOne,
};
