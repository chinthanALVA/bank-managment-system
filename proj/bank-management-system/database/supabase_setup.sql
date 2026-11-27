-- Run this entire file in the Supabase SQL Editor.
-- It creates the schema and development seed data used by the Bank Management System.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS loan_payments CASCADE;
DROP TABLE IF EXISTS loans CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('CUSTOMER', 'TELLER', 'ADMIN')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  full_name VARCHAR(120) NOT NULL,
  dob DATE NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  address TEXT NOT NULL,
  id_type VARCHAR(30) NOT NULL,
  id_number VARCHAR(50) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_customer_dob CHECK (dob < CURRENT_DATE)
);

CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  account_number VARCHAR(20) NOT NULL UNIQUE,
  account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('SAVINGS', 'CURRENT')),
  balance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
  minimum_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (minimum_balance >= 0),
  daily_limit NUMERIC(15,2) NOT NULL DEFAULT 50000.00 CHECK (daily_limit > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'FROZEN', 'CLOSED')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at TIMESTAMPTZ NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT chk_closed_account CHECK (
    (status = 'CLOSED' AND closed_at IS NOT NULL AND balance = 0)
    OR (status <> 'CLOSED' AND closed_at IS NULL)
  )
);

CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  related_account_id UUID REFERENCES accounts(id) ON DELETE RESTRICT,
  type VARCHAR(20) NOT NULL CHECK (type IN ('DEPOSIT', 'WITHDRAWAL', 'TRANSFER_IN', 'TRANSFER_OUT')),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  balance_after NUMERIC(15,2) NOT NULL CHECK (balance_after >= 0),
  idempotency_key VARCHAR(100),
  description TEXT,
  performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_related_account_diff CHECK (related_account_id IS NULL OR related_account_id <> account_id)
);

CREATE UNIQUE INDEX uq_transactions_idempotency_key
  ON transactions(idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  principal NUMERIC(15,2) NOT NULL CHECK (principal > 0),
  interest_rate NUMERIC(7,4) NOT NULL CHECK (interest_rate >= 0),
  tenure_months INTEGER NOT NULL CHECK (tenure_months > 0),
  monthly_emi NUMERIC(15,2) NOT NULL CHECK (monthly_emi > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CLOSED')),
  applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at TIMESTAMPTZ NULL
);

CREATE TABLE loan_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE RESTRICT,
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  principal_component NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (principal_component >= 0),
  interest_component NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (interest_component >= 0),
  remaining_principal NUMERIC(15,2) NOT NULL CHECK (remaining_principal >= 0),
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_loan_payment_due UNIQUE (loan_id, due_date)
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID NULL,
  ip_address VARCHAR(45),
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_customers_user_id ON customers(user_id);
CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_accounts_customer_id ON accounts(customer_id);
CREATE INDEX idx_accounts_status ON accounts(status);
CREATE INDEX idx_transactions_account_created ON transactions(account_id, created_at DESC);
CREATE INDEX idx_transactions_type_created ON transactions(type, created_at DESC);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);
CREATE INDEX idx_loans_customer_status ON loans(customer_id, status);
CREATE INDEX idx_loan_payments_loan_due ON loan_payments(loan_id, due_date);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_user_created ON audit_logs(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_customers_updated_at
BEFORE UPDATE ON customers
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed data; demo password: Password123!
INSERT INTO users (username, email, password_hash, role) VALUES
  ('admin', 'admin@bank.local', crypt('Password123!', gen_salt('bf', 10)), 'ADMIN'),
  ('teller', 'teller@bank.local', crypt('Password123!', gen_salt('bf', 10)), 'TELLER'),
  ('alice', 'alice@example.com', crypt('Password123!', gen_salt('bf', 10)), 'CUSTOMER'),
  ('bob', 'bob@example.com', crypt('Password123!', gen_salt('bf', 10)), 'CUSTOMER')
ON CONFLICT (email) DO NOTHING;

INSERT INTO customers (user_id, full_name, dob, email, phone, address, id_type, id_number)
SELECT u.id, 'Alice Johnson', DATE '1995-04-12', u.email, '+1-555-0101', '101 Main Street, Springfield', 'PASSPORT', 'P-ALICE-001'
FROM users u WHERE u.username = 'alice'
ON CONFLICT (id_number) DO NOTHING;

INSERT INTO customers (user_id, full_name, dob, email, phone, address, id_type, id_number)
SELECT u.id, 'Bob Martinez', DATE '1992-09-28', u.email, '+1-555-0102', '202 Oak Avenue, Springfield', 'DRIVING_LICENSE', 'DL-BOB-002'
FROM users u WHERE u.username = 'bob'
ON CONFLICT (id_number) DO NOTHING;

INSERT INTO accounts (customer_id, account_number, account_type, balance, minimum_balance, daily_limit, status)
SELECT c.id, 'SAV100000000001', 'SAVINGS', 12500.00, 1000.00, 50000.00, 'ACTIVE'
FROM customers c WHERE c.email = 'alice@example.com' ON CONFLICT (account_number) DO NOTHING;

INSERT INTO accounts (customer_id, account_number, account_type, balance, minimum_balance, daily_limit, status)
SELECT c.id, 'CUR100000000002', 'CURRENT', 8200.00, 500.00, 100000.00, 'ACTIVE'
FROM customers c WHERE c.email = 'bob@example.com' ON CONFLICT (account_number) DO NOTHING;

INSERT INTO accounts (customer_id, account_number, account_type, balance, minimum_balance, daily_limit, status)
SELECT c.id, 'SAV100000000003', 'SAVINGS', 3000.00, 500.00, 50000.00, 'FROZEN'
FROM customers c WHERE c.email = 'alice@example.com' ON CONFLICT (account_number) DO NOTHING;

INSERT INTO transactions (account_id, type, amount, balance_after, idempotency_key, description, performed_by)
SELECT a.id, 'DEPOSIT', 12500.00, 12500.00, 'seed-deposit-alice-001', 'Initial seeded deposit', u.id
FROM accounts a JOIN customers c ON c.id = a.customer_id JOIN users u ON u.id = c.user_id
WHERE a.account_number = 'SAV100000000001' ON CONFLICT DO NOTHING;

INSERT INTO transactions (account_id, type, amount, balance_after, idempotency_key, description, performed_by)
SELECT a.id, 'DEPOSIT', 8200.00, 8200.00, 'seed-deposit-bob-001', 'Initial seeded deposit', u.id
FROM accounts a JOIN customers c ON c.id = a.customer_id JOIN users u ON u.id = c.user_id
WHERE a.account_number = 'CUR100000000002' ON CONFLICT DO NOTHING;

INSERT INTO audit_logs (user_id, action, entity_type, ip_address, details)
SELECT u.id, 'SEED_DATABASE', 'SYSTEM', '127.0.0.1', '{"source":"supabase_setup.sql","environment":"development"}'::JSONB
FROM users u WHERE u.username = 'admin';
