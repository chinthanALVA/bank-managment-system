-- Seed data for local development.
-- Demo password for all seeded users: Password123!

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (username, email, password_hash, role)
VALUES
    ('admin', 'admin@bank.local', crypt('Password123!', gen_salt('bf', 10)), 'ADMIN'),
    ('teller', 'teller@bank.local', crypt('Password123!', gen_salt('bf', 10)), 'TELLER'),
    ('alice', 'alice@example.com', crypt('Password123!', gen_salt('bf', 10)), 'CUSTOMER'),
    ('bob', 'bob@example.com', crypt('Password123!', gen_salt('bf', 10)), 'CUSTOMER')
ON CONFLICT (email) DO NOTHING;

INSERT INTO customers (user_id, full_name, dob, email, phone, address, id_type, id_number)
SELECT u.id, 'Alice Johnson', DATE '1995-04-12', u.email,
       '+1-555-0101', '101 Main Street, Springfield', 'PASSPORT', 'P-ALICE-001'
FROM users u WHERE u.username = 'alice'
ON CONFLICT (id_number) DO NOTHING;

INSERT INTO customers (user_id, full_name, dob, email, phone, address, id_type, id_number)
SELECT u.id, 'Bob Martinez', DATE '1992-09-28', u.email,
       '+1-555-0102', '202 Oak Avenue, Springfield', 'DRIVING_LICENSE', 'DL-BOB-002'
FROM users u WHERE u.username = 'bob'
ON CONFLICT (id_number) DO NOTHING;

INSERT INTO accounts (customer_id, account_number, account_type, balance, minimum_balance, daily_limit, status)
SELECT c.id, 'SAV100000000001', 'SAVINGS', 12500.00, 1000.00, 50000.00, 'ACTIVE'
FROM customers c WHERE c.email = 'alice@example.com'
ON CONFLICT (account_number) DO NOTHING;

INSERT INTO accounts (customer_id, account_number, account_type, balance, minimum_balance, daily_limit, status)
SELECT c.id, 'CUR100000000002', 'CURRENT', 8200.00, 500.00, 100000.00, 'ACTIVE'
FROM customers c WHERE c.email = 'bob@example.com'
ON CONFLICT (account_number) DO NOTHING;

INSERT INTO accounts (customer_id, account_number, account_type, balance, minimum_balance, daily_limit, status)
SELECT c.id, 'SAV100000000003', 'SAVINGS', 3000.00, 500.00, 50000.00, 'FROZEN'
FROM customers c WHERE c.email = 'alice@example.com'
ON CONFLICT (account_number) DO NOTHING;

INSERT INTO transactions (
    account_id, related_account_id, type, amount, balance_after,
    idempotency_key, description, performed_by
)
SELECT a.id, NULL, 'DEPOSIT', 12500.00, 12500.00,
       'seed-deposit-alice-001', 'Initial seeded deposit', u.id
FROM accounts a
JOIN customers c ON c.id = a.customer_id
JOIN users u ON u.id = c.user_id
WHERE a.account_number = 'SAV100000000001'
ON CONFLICT DO NOTHING;

INSERT INTO transactions (
    account_id, related_account_id, type, amount, balance_after,
    idempotency_key, description, performed_by
)
SELECT a.id, NULL, 'DEPOSIT', 8200.00, 8200.00,
       'seed-deposit-bob-001', 'Initial seeded deposit', u.id
FROM accounts a
JOIN customers c ON c.id = a.customer_id
JOIN users u ON u.id = c.user_id
WHERE a.account_number = 'CUR100000000002'
ON CONFLICT DO NOTHING;

INSERT INTO loans (
    customer_id, approved_by, principal, interest_rate,
    tenure_months, monthly_emi, status, decided_at
)
SELECT c.id, admin.id, 100000.00, 10.5000, 12,
       8799.20, 'APPROVED', CURRENT_TIMESTAMP
FROM customers c
CROSS JOIN users admin
WHERE c.email = 'alice@example.com' AND admin.username = 'admin'
ON CONFLICT DO NOTHING;

INSERT INTO loan_payments (
    loan_id, amount, principal_component, interest_component,
    remaining_principal, due_date, paid_at
)
SELECT l.id, 8799.20, 7923.20, 876.00, 92076.80,
       CURRENT_DATE + 30, NULL
FROM loans l
JOIN customers c ON c.id = l.customer_id
WHERE c.email = 'alice@example.com'
LIMIT 1
ON CONFLICT (loan_id, due_date) DO NOTHING;

INSERT INTO audit_logs (user_id, action, entity_type, ip_address, details)
SELECT u.id, 'SEED_DATABASE', 'SYSTEM', '127.0.0.1',
       '{"source":"seed.sql","environment":"development"}'::JSONB
FROM users u WHERE u.username = 'admin'
ON CONFLICT DO NOTHING;
