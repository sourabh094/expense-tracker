import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';

export const ALLOWED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY'];
export const ALLOWED_THEMES = ['light', 'dark', 'system'];

function mapUser(row, includePassword = false) {
  if (!row) return null;
  const user = {
    _id: String(row.id), id: String(row.id), name: row.name, email: row.email,
    initialBalance: Number(row.initial_balance), currency: row.currency, theme: row.theme,
    createdAt: row.created_at, updatedAt: row.updated_at,
    comparePassword: (candidate) => bcrypt.compare(candidate, row.password),
  };
  if (includePassword) user.password = row.password;
  return user;
}

export class User {
  static async findById(id) {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
    return mapUser(rows[0]);
  }
  static async findOne({ email }) {
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
    const row = rows[0];
    if (!row) return null;
    return mapUser(row);
  }
  static async findOneWithPassword({ email }) {
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
    return mapUser(rows[0], true);
  }
  static async create(data) {
    const password = await bcrypt.hash(data.password, 12);
    const { rows } = await query(
      `INSERT INTO users (name,email,password,initial_balance,currency) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [data.name, data.email, password, data.initialBalance, data.currency || 'INR']
    );
    return mapUser(rows[0]);
  }
  static async findByIdAndUpdate(id, update) {
    const values = update.$set || update;
    const keys = Object.keys(values);
    if (!keys.length) return User.findById(id);
    const columns = { name: 'name', currency: 'currency', theme: 'theme', initialBalance: 'initial_balance' };
    const assignments = [];
    const params = [];
    for (const key of keys) {
      if (!columns[key]) continue;
      params.push(values[key]);
      assignments.push(`${columns[key]} = $${params.length}`);
    }
    params.push(id);
    const { rows } = await query(`UPDATE users SET ${assignments.join(', ')}, updated_at = now() WHERE id = $${params.length} RETURNING *`, params);
    return mapUser(rows[0]);
  }
}
