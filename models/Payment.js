'use strict';

const { pool } = require('../config/database');

const SELECT = `
  SELECT
    id, customer_id AS customerId, provider,
    provider_payment_id AS providerPaymentId,
    external_reference AS externalReference,
    amount, status, status_detail AS statusDetail,
    qr_code AS qrCode, qr_code_base64 AS qrCodeBase64,
    ticket_url AS ticketUrl, expires_at AS expiresAt,
    paid_at AS paidAt, created_at AS createdAt
  FROM payments`;

function parseRow(row) {
  if (!row) return null;
  return { ...row, amount: Number(row.amount) };
}

/**
 * Cria uma cobranca. A expiracao e calculada pelo proprio MySQL
 * (DATE_ADD(NOW(), ...)) para nao depender do fuso do processo Node.
 */
async function create(payment) {
  const useExpiration = Number.isInteger(payment.expiresInMinutes) && payment.expiresInMinutes > 0;
  const expiresSql = useExpiration ? 'DATE_ADD(NOW(), INTERVAL ? MINUTE)' : 'NULL';

  const params = [
    payment.customerId,
    payment.provider || 'mercadopago',
    payment.providerPaymentId || null,
    payment.externalReference,
    payment.amount,
    payment.status || 'pending',
    payment.statusDetail || null,
    payment.qrCode || null,
    payment.qrCodeBase64 || null,
    payment.ticketUrl || null,
  ];

  if (useExpiration) params.push(payment.expiresInMinutes);
  params.push(payment.rawResponse ? JSON.stringify(payment.rawResponse) : null);

  const [result] = await pool.query(
    `INSERT INTO payments
      (customer_id, provider, provider_payment_id, external_reference, amount, status,
       status_detail, qr_code, qr_code_base64, ticket_url, expires_at, raw_response)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${expiresSql}, ?)`,
    params
  );
  return findById(result.insertId);
}

async function findById(id) {
  const [rows] = await pool.query(`${SELECT} WHERE id = ? LIMIT 1`, [id]);
  return parseRow(rows[0]);
}

async function findByExternalReference(reference) {
  const [rows] = await pool.query(`${SELECT} WHERE external_reference = ? LIMIT 1`, [reference]);
  return parseRow(rows[0]);
}

async function findByProviderPaymentId(providerPaymentId) {
  const [rows] = await pool.query(
    `${SELECT} WHERE provider_payment_id = ? LIMIT 1`,
    [String(providerPaymentId)]
  );
  return parseRow(rows[0]);
}

/**
 * Retorna um PIX pendente e ainda valido do cliente (para reaproveitar o QR Code).
 */
async function findReusablePending(customerId) {
  const [rows] = await pool.query(
    `${SELECT}
     WHERE customer_id = ? AND status = 'pending'
       AND (expires_at IS NULL OR expires_at > NOW())
     ORDER BY created_at DESC LIMIT 1`,
    [customerId]
  );
  return parseRow(rows[0]);
}

async function updateProviderData(id, data) {
  const fields = [];
  const values = [];

  const map = {
    providerPaymentId: 'provider_payment_id',
    status: 'status',
    statusDetail: 'status_detail',
    paidAt: 'paid_at',
    rawResponse: 'raw_response',
  };

  Object.entries(map).forEach(([key, column]) => {
    if (data[key] !== undefined) {
      fields.push(`${column} = ?`);
      values.push(key === 'rawResponse' ? JSON.stringify(data[key]) : data[key]);
    }
  });

  if (fields.length === 0) return findById(id);

  values.push(id);
  await pool.query(`UPDATE payments SET ${fields.join(', ')} WHERE id = ?`, values);
  return findById(id);
}

async function listByCustomer(customerId, limit = 20) {
  const [rows] = await pool.query(
    `${SELECT} WHERE customer_id = ? ORDER BY created_at DESC LIMIT ?`,
    [customerId, limit]
  );
  return rows.map(parseRow);
}

module.exports = {
  create,
  findById,
  findByExternalReference,
  findByProviderPaymentId,
  findReusablePending,
  updateProviderData,
  listByCustomer,
};
