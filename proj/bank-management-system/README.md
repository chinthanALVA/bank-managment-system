# Bank Management System

A local full-stack banking demonstration built with plain HTML/CSS/JavaScript, Node.js/Express, PostgreSQL, and the `pg` library.

## Features

- Customer, teller, and admin roles
- JWT sessions in HTTP-only cookies
- Parameterized PostgreSQL queries
- Atomic, row-locked deposits, withdrawals, and transfers
- Idempotency keys for repeat-safe money operations
- Minimum-balance and daily-limit checks
- Statements with filters and CSV export
- Loan applications, decisions, EMI calculation, and payments
- Admin dashboard and audit logs
- Helmet, CORS allowlisting, login rate limiting, validation, and centralized errors

## Project structure

```text
backend/src/{config,routes,controllers,services,middleware,models,utils}
frontend/{pages,css,js}
database/schema.sql
 database/seed.sql
```

## Requirements

- Node.js 18+
- Supabase-hosted PostgreSQL or PostgreSQL 13+
- Modern browser

## Supabase setup

1. Open the Supabase project SQL Editor.
2. Run `database/supabase_setup.sql` once. It creates the complete schema and development seed records.
3. In Supabase, open **Connect** and copy the PostgreSQL connection string for the project.
4. Set `DATABASE_URL` in `.env` using the database password. A direct connection format is:

```text
postgresql://postgres:<DATABASE_PASSWORD>@db.eqyuylinrxcmakqynigo.supabase.co:5432/postgres
```

The project URL and publishable key identify your Supabase project. They do not replace the PostgreSQL database password. The Express backend connects to Supabase PostgreSQL through `pg` and should not expose the database connection string or publishable key.

5. Set a random `JWT_SECRET`, then install and start:

```powershell
npm install
npm start
```

The API runs at `http://127.0.0.1:3000`. Serve the frontend with Live Server or:

```powershell
cd frontend
npx serve -l 5500
```

Keep `FRONTEND_ORIGIN=http://127.0.0.1:5500` in `.env`.

## Demo credentials

The seeded users all use password `Password123!`:

| Role | Username | Email |
|---|---|---|
| Admin | `admin` | `admin@bank.local` |
| Teller | `teller` | `teller@bank.local` |
| Customer | `alice` | `alice@example.com` |
| Customer | `bob` | `bob@example.com` |

Seed customer UUIDs and account IDs are returned by the database or API. Account numbers include `SAV100000000001` and `CUR100000000002`.

To access the dashboard, serve the frontend locally and sign in at `frontend/pages/login.html` with one of the seeded demo accounts above. The backend sets a session cookie after successful authentication.

## API endpoints

All responses use:

```json
{ "success": true, "data": {}, "error": null }
```

### Authentication

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

### Customers

- `POST /api/v1/customers`
- `GET /api/v1/customers`
- `GET /api/v1/customers/:id`
- `PUT /api/v1/customers/:id`

### Accounts

- `POST /api/v1/accounts`
- `GET /api/v1/accounts`
- `GET /api/v1/accounts/:id`
- `POST /api/v1/accounts/:id/freeze`
- `POST /api/v1/accounts/:id/close`

### Transactions and statements

- `POST /api/v1/transactions/deposit`
- `POST /api/v1/transactions/withdraw`
- `POST /api/v1/transactions/transfer`
- `GET /api/v1/transactions/accounts/:id/transactions?page=1&pageSize=20&from=&to=&type=`
- `GET /api/v1/transactions/accounts/:id/statements.csv`

### Loans

- `POST /api/v1/loans`
- `GET /api/v1/loans`
- `POST /api/v1/loans/:id/approve`
- `POST /api/v1/loans/:id/reject`
- `POST /api/v1/loans/:id/payments`

### Admin

- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/audit-logs?page=1&pageSize=20`

## Money and transaction safety

- `NUMERIC(15,2)` is used for money.
- Decimal values are converted to cents before balance arithmetic.
- Transfer operations execute `BEGIN`, lock both account rows with `SELECT ... FOR UPDATE`, validate state and limits, update balances, insert both transaction entries, and then `COMMIT`.
- Every failure triggers `ROLLBACK`.
- Optional `idempotencyKey` values prevent duplicate operation processing.

## ER diagram

```mermaid
erDiagram
    USERS ||--o| CUSTOMERS : owns
    CUSTOMERS ||--o{ ACCOUNTS : has
    ACCOUNTS ||--o{ TRANSACTIONS : contains
    ACCOUNTS o|--o{ TRANSACTIONS : related_to
    CUSTOMERS ||--o{ LOANS : applies
    USERS o|--o{ LOANS : approves
    LOANS ||--o{ LOAN_PAYMENTS : receives
    USERS o|--o{ AUDIT_LOGS : performs

    USERS { uuid id PK string role }
    CUSTOMERS { uuid id PK uuid user_id FK string id_number UK }
    ACCOUNTS { uuid id PK uuid customer_id FK string account_number UK numeric balance }
    TRANSACTIONS { uuid id PK uuid account_id FK numeric amount numeric balance_after }
    LOANS { uuid id PK uuid customer_id FK numeric principal string status }
    LOAN_PAYMENTS { uuid id PK uuid loan_id FK numeric amount date due_date }
    AUDIT_LOGS { uuid id PK uuid user_id FK string action ip_address ip }
```

## Tests

```powershell
npm test
```

Tests cover idempotency and overdraft rollback behavior. PostgreSQL-backed tests require a test database and can be extended with Supertest for full HTTP coverage.
