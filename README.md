# Ledgerly — Personal Money & Expense Tracker

A complete full-stack **PERN** (PostgreSQL, Express.js, React, Node.js) web application for tracking your personal money balance, daily/weekly/monthly cash flow, and exact date-wise historical opening and closing balances in the **Asia/Kolkata (IST)** timezone.

---

## Features

- **JWT Authentication & Security**: Registration, login, logout, bcrypt password hashing, protected routes, strict per-user data isolation, Helmet headers, CORS configuration, and rate limiting.
- **Dynamic Balance Engine (Single Source of Truth)**:
  - `Current Balance = Initial Balance + Total Income − Total Expenses`
  - Current balance is **never** stored separately, preventing any drift or inconsistency.
  - Chronological server-side validation ensures you cannot spend more than your available balance (including backdated expenses, edits, deletions, and initial balance reductions).
- **Date-wise Transaction History (`Asia/Kolkata`)**:
  - Pick any historical date and view all transactions for that IST day alongside **Opening Balance**, **Money Added**, **Money Spent**, **Net Change**, and **Closing Balance**.
  - Adding transactions on later dates never alters previous dates' closing balances.
- **Main Dashboard**:
  - Current Balance, Initial Balance, Total Income, and Total Expenses cards.
  - Today's Summary (Added, Spent, Net Change, Transaction Count).
  - Interactive Recharts visualizations: Income vs Expenses donut chart, 14-day Daily Spending & Income area chart, and 6-month Monthly Income vs Expenses bar chart.
  - Recent transactions table with quick edit & delete actions.
- **Search, Filters & Pagination**:
  - Search by reason, filter by type (Income/Expense), category, date range, sort newest/oldest, and paginated results.
- **Daily, Weekly & Monthly Reports**:
  - Daily report with opening/closing balances and category breakdown.
  - Weekly report (Monday–Sunday IST) with daily opening/closing table and bar chart.
  - Monthly report with daily spending chart and category-wise expense breakdown.
- **Settings & Personalization**:
  - Edit profile name, change currency (default `INR ₹`, also `USD`, `EUR`, `GBP`, `JPY`), switch Light / Dark / System theme, and adjust initial balance with confirmation and full explanation.
- **Responsive Modern UI**:
  - Desktop sidebar, tablet slide-over drawer, mobile bottom quick navigation bar, smooth hover transitions, toast notifications, loading/empty/error states.

---

## Project Structure

```text
expense-tracker/
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/db.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   └── Transaction.js
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   └── errorHandler.js
│   │   ├── utils/
│   │   │   ├── balance.js
│   │   │   ├── categories.js
│   │   │   ├── money.js
│   │   │   └── timezone.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── transactionController.js
│   │   │   ├── dashboardController.js
│   │   │   └── reportController.js
│   │   └── routes/
│   │       ├── authRoutes.js
│   │       ├── transactionRoutes.js
│   │       ├── dashboardRoutes.js
│   │       └── reportRoutes.js
│   └── tests/
│       └── api.test.js
└── client/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/axios.js
        ├── context/
        ├── utils/
        ├── components/
        └── pages/
```

---

## Prerequisites

- **Node.js** v18+ (tested on Node v24)
- **npm** v9+
- **PostgreSQL** (local PostgreSQL or a hosted PostgreSQL provider such as Neon, Supabase, or AWS RDS)

---

## Setup Instructions

### 1. Install Dependencies

From the project root:

```bash
npm run install:all
```

Or individually:

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure Environment Variables

Copy the example env files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

On Windows PowerShell:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Edit **`server/.env`**:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:password@localhost:5432/expense_tracker
JWT_SECRET=your_long_random_secret_key_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

Edit **`client/.env`** (optional — Vite proxies `/api` to `http://localhost:5000` in dev):

```env
VITE_API_URL=http://localhost:5000/api
```

> **Security Tip:** Generate a strong `JWT_SECRET` with:
> `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

### 3. Configure PostgreSQL

- Create a PostgreSQL database locally or with a hosted provider, then set `DATABASE_URL` in `server/.env` to its connection string.
- On startup, the API creates its `users` and `transactions` tables and indexes automatically.

The API creates the `users` and `transactions` tables and their indexes automatically when it connects.

### 4. Start the Application

Open two terminals from the project root:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```bash
npm run dev:server
```

**Terminal 2 — Frontend App (`http://localhost:5173`):**
```bash
npm run dev:client
```

Then open `http://localhost:5173` in your browser.

---

## REST API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/register` | Register user & set initial balance |
| `POST` | `/api/auth/login` | Log in & receive JWT |
| `GET` | `/api/auth/me` | Current user & balance summary |
| `PUT` | `/api/auth/profile` | Update name, currency, or theme |
| `PUT` | `/api/auth/initial-balance` | Update initial balance (validated) |
| `GET` | `/api/transactions/categories` | Default + user custom categories |
| `POST` | `/api/transactions` | Create income or expense |
| `GET` | `/api/transactions` | List, filter, search, paginate, or `date` ledger |
| `GET` | `/api/transactions/:id` | Get a single transaction |
| `PUT` | `/api/transactions/:id` | Update a transaction |
| `DELETE` | `/api/transactions/:id` | Delete a transaction |
| `GET` | `/api/dashboard/summary` | KPIs, today's summary, recent txs & charts |
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | Daily report with opening/closing balance |
| `GET` | `/api/reports/weekly?date=YYYY-MM-DD` | Weekly report (Mon–Sun IST) |
| `GET` | `/api/reports/monthly?month=YYYY-MM` | Monthly report with category breakdown |

---

## Running Tests & Production Build

### Automated API Integration Tests

The API integration suite uses a dedicated PostgreSQL database. Set `TEST_DATABASE_URL` to a disposable database before running it; the suite clears its tables at startup. It covers authentication, user isolation, IST timezone boundaries, historical balances, overspending protection, editing/deleting, filtering, dashboard, and reports:

```bash
npm test
```

### Frontend Production Build

```bash
npm run build
```

The optimized static bundle is written to `client/dist/`.
