import pg from 'pg';

const { Pool } = pg;
let pool;

export async function connectDB(uri = process.env.DATABASE_URL) {
  if (!uri) throw new Error('DATABASE_URL environment variable is not set.');
  pool = new Pool({
    connectionString: uri,
    ssl: process.env.PGSSLMODE === 'disable' ? false : (process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined),
    max: Number(process.env.PGPOOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  await pool.query('SELECT 1');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(80) NOT NULL CHECK (char_length(trim(name)) >= 2),
      email VARCHAR(320) NOT NULL UNIQUE,
      password TEXT NOT NULL,
      initial_balance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (initial_balance >= 0),
      currency VARCHAR(3) NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR','USD','EUR','GBP','JPY')),
      theme VARCHAR(10) NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(10) NOT NULL CHECK (type IN ('income','expense')),
      amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
      reason VARCHAR(200) NOT NULL CHECK (char_length(trim(reason)) > 0),
      category VARCHAR(50) NOT NULL DEFAULT 'Other',
      transaction_date TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions(user_id, transaction_date DESC, created_at DESC);
    CREATE INDEX IF NOT EXISTS transactions_user_type_date_idx ON transactions(user_id, type, transaction_date DESC);
    CREATE INDEX IF NOT EXISTS transactions_user_category_date_idx ON transactions(user_id, category, transaction_date DESC);
  `);
  return pool;
}

export function query(text, params) {
  if (!pool) throw new Error('PostgreSQL has not connected.');
  return pool.query(text, params);
}

export async function disconnectDB() {
  if (pool) {
    const current = pool;
    pool = undefined;
    await current.end();
  }
}
