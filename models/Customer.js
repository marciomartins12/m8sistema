'use strict';

const { pool } = require('../config/database');

const SELECT = 'SELECT id, cpf, created_at AS createdAt, updated_at AS updatedAt FROM customers';

async function findById(id) {
  const [rows] = await pool.query(`${SELECT} WHERE id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

async function findByCpf(cpf) {
  const [rows] = await pool.query(`${SELECT} WHERE cpf = ? LIMIT 1`, [cpf]);
  return rows[0] || null;
}

/**
 * Busca o cliente pelo CPF ou cria um novo, de forma atomica e segura
 * para requisicoes concorrentes (ON DUPLICATE KEY + LAST_INSERT_ID).
 */
async function findOrCreateByCpf(cpf) {
  const [result] = await pool.query(
    `INSERT INTO customers (cpf) VALUES (?)
     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
    [cpf]
  );
  const id = result.insertId;
  return findById(id);
}

module.exports = { findById, findByCpf, findOrCreateByCpf };
