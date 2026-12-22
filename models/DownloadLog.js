'use strict';

const { pool } = require('../config/database');

async function create(log) {
  const [result] = await pool.query(
    `INSERT INTO download_logs (customer_id, credit_id, ip, user_agent)
     VALUES (?, ?, ?, ?)`,
    [log.customerId, log.creditId || null, log.ip || null, log.userAgent || null]
  );
  return result.insertId;
}

async function listByCustomer(customerId, limit = 20) {
  const [rows] = await pool.query(
    `SELECT id, customer_id AS customerId, credit_id AS creditId,
            ip, user_agent AS userAgent, created_at AS createdAt
     FROM download_logs WHERE customer_id = ? ORDER BY created_at DESC LIMIT ?`,
    [customerId, limit]
  );
  return rows;
}

module.exports = { create, listByCustomer };
