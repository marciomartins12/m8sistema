-- ------------------------------------------------------------------
-- Estrutura do banco de dados (MySQL 5.7+ / 8.x)
-- ------------------------------------------------------------------

SET NAMES utf8mb4;

-- Clientes identificados pelo CPF
CREATE TABLE IF NOT EXISTS customers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cpf VARCHAR(11) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_customers_cpf (cpf)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cobrancas PIX geradas (uma por tentativa de pagamento)
CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  provider VARCHAR(30) NOT NULL DEFAULT 'mercadopago',
  provider_payment_id VARCHAR(64) DEFAULT NULL,
  external_reference VARCHAR(64) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  status_detail VARCHAR(60) DEFAULT NULL,
  qr_code TEXT,
  qr_code_base64 MEDIUMTEXT,
  ticket_url VARCHAR(500) DEFAULT NULL,
  expires_at DATETIME DEFAULT NULL,
  paid_at DATETIME DEFAULT NULL,
  raw_response JSON DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_external_reference (external_reference),
  UNIQUE KEY uq_payments_provider_payment (provider, provider_payment_id),
  KEY idx_payments_customer (customer_id),
  KEY idx_payments_customer_status (customer_id, status),
  CONSTRAINT fk_payments_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Credito de download: criado quando o pagamento e aprovado.
-- Libera exatamente UM download. Ao iniciar o download, vira "used".
CREATE TABLE IF NOT EXISTS access_credits (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  payment_id INT UNSIGNED NOT NULL,
  status ENUM('available','used','expired') NOT NULL DEFAULT 'available',
  used_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_credits_payment (payment_id),
  KEY idx_credits_customer_status (customer_id, status),
  CONSTRAINT fk_credits_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE,
  CONSTRAINT fk_credits_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historico/auditoria de downloads
CREATE TABLE IF NOT EXISTS download_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  credit_id INT UNSIGNED DEFAULT NULL,
  ip VARCHAR(45) DEFAULT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_download_logs_customer (customer_id),
  CONSTRAINT fk_download_logs_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
