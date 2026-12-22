'use strict';

/**
 * Cria o banco (se nao existir) e executa database/schema.sql.
 * Uso: npm run db:init
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config/env');

async function main() {
  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');

  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
    // MySQL 8 (caching_sha2_password): conexao local, troca de chave interna.
    allowPublicKeyRetrieval: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.changeUser({ database: config.db.database });
    await connection.query(schema);
    console.log(`Banco "${config.db.database}" pronto. Tabelas criadas/atualizadas com sucesso.`);
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Falha ao inicializar o banco:', err.message);
  process.exit(1);
});
