import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';

let app;
let tokenA;
let tokenB;
let txDec23IncomeId;
let txDec23ExpenseId;
let txJan01ExpenseId;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_secret_key_for_automated_verification_only_12345';
  process.env.JWT_EXPIRES_IN = '1d';

  if (!process.env.TEST_DATABASE_URL) {
    throw new Error('Set TEST_DATABASE_URL to a dedicated disposable PostgreSQL database before running tests.');
  }
  await connectDB(process.env.TEST_DATABASE_URL);
  const { query } = await import('../src/config/db.js');
  await query('TRUNCATE transactions, users RESTART IDENTITY CASCADE');
  app = createApp();
});

after(async () => {
  await disconnectDB();
});

describe('Personal Money & Expense Tracker API (PostgreSQL)', () => {
  it('1. Rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('2. Registers User A with initial balance of ₹5,000 and hashes password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'password123',
      initialBalance: 5000,
      currency: 'INR',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);
    assert.equal(res.body.user.initialBalance, 5000);
    assert.equal(res.body.user.balanceSummary.currentBalance, 5000);
    assert.equal(res.body.user.password, undefined);
    tokenA = res.body.token;

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Aarav Duplicate',
      email: 'aarav@example.com',
      password: 'password123',
      initialBalance: 1000,
    });
    assert.equal(dup.status, 409);
  });

  it('3. Logs in User A and rejects wrong password', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'wrongpassword',
    });
    assert.equal(bad.status, 401);

    const good = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'password123',
    });
    assert.equal(good.status, 200);
    assert.ok(good.body.token);
    tokenA = good.body.token;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'aarav@example.com');
  });

  it('4. Records transactions on 23 Dec 2026 including IST midnight edge cases', async () => {
    // 00:30 IST on 2026-12-23 == 19:00 UTC on 2026-12-22!
    const inc = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'income',
        amount: 3000,
        reason: 'Received money from friend',
        category: 'Personal',
        date: '2026-12-23',
        time: '00:30',
      });
    assert.equal(inc.status, 201);
    assert.equal(inc.body.transaction.date, '2026-12-23');
    assert.equal(inc.body.transaction.time, '00:30');
    assert.equal(inc.body.balanceSummary.currentBalance, 8000);
    txDec23IncomeId = inc.body.transaction._id;

    // 23:45 IST on 2026-12-23
    const exp = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 850,
        reason: 'Grocery shopping',
        category: 'Food',
        date: '2026-12-23',
        time: '23:45',
      });
    assert.equal(exp.status, 201);
    assert.equal(exp.body.transaction.date, '2026-12-23');
    assert.equal(exp.body.transaction.time, '23:45');
    assert.equal(exp.body.balanceSummary.currentBalance, 7150);
    txDec23ExpenseId = exp.body.transaction._id;

    // Verify historical day summary for 2026-12-23
    const hist = await request(app)
      .get('/api/transactions?date=2026-12-23')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(hist.status, 200);
    assert.equal(hist.body.transactions.length, 2);
    assert.equal(hist.body.daySummary.openingBalance, 5000);
    assert.equal(hist.body.daySummary.totalIncome, 3000);
    assert.equal(hist.body.daySummary.totalExpense, 850);
    assert.equal(hist.body.daySummary.netChange, 2150);
    assert.equal(hist.body.daySummary.closingBalance, 7150);
  });

  it('5. Future transactions on 1 Jan 2027 do NOT alter 23 Dec 2026 closing balance', async () => {
    const res1 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'income',
        amount: 2000,
        reason: 'Freelance bonus',
        category: 'Freelance',
        date: '2027-01-01',
        time: '10:00',
      });
    assert.equal(res1.status, 201);
    assert.equal(res1.body.balanceSummary.currentBalance, 9150);

    const res2 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 500,
        reason: 'New Year lunch',
        category: 'Food',
        date: '2027-01-01',
        time: '13:15',
      });
    assert.equal(res2.status, 201);
    assert.equal(res2.body.balanceSummary.currentBalance, 8650);
    txJan01ExpenseId = res2.body.transaction._id;

    // 23 Dec 2026 MUST STILL show opening 5000, closing 7150
    const dec23 = await request(app)
      .get('/api/transactions?date=2026-12-23')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(dec23.status, 200);
    assert.equal(dec23.body.daySummary.openingBalance, 5000);
    assert.equal(dec23.body.daySummary.closingBalance, 7150);

    // 1 Jan 2027 MUST show opening 7150, added 2000, spent 500, closing 8650
    const jan01 = await request(app)
      .get('/api/transactions?date=2027-01-01')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(jan01.status, 200);
    assert.equal(jan01.body.daySummary.openingBalance, 7150);
    assert.equal(jan01.body.daySummary.totalIncome, 2000);
    assert.equal(jan01.body.daySummary.totalExpense, 500);
    assert.equal(jan01.body.daySummary.closingBalance, 8650);
  });

  it('6. Enforces insufficient balance rules (current, backdated, validation)', async () => {
    // Reject zero/negative amount
    const zero = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 0,
        reason: 'Invalid',
        category: 'Food',
        date: '2027-01-01',
        time: '14:00',
      });
    assert.equal(zero.status, 400);

    // Reject missing reason
    const noReason = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 100,
        reason: '   ',
        category: 'Food',
        date: '2027-01-01',
        time: '14:00',
      });
    assert.equal(noReason.status, 400);

    // Reject overspending beyond current balance (8650)
    const overspend = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 9000,
        reason: 'Laptop',
        category: 'Shopping',
        date: '2027-01-01',
        time: '15:00',
      });
    assert.equal(overspend.status, 400);
    assert.match(overspend.body.message, /Insufficient balance/i);

    // Reject backdated expense on 2026-12-20 when only ₹5,000 existed
    const backdatedOver = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 6000,
        reason: 'Old purchase',
        category: 'Shopping',
        date: '2026-12-20',
        time: '12:00',
      });
    assert.equal(backdatedOver.status, 400);
    assert.match(backdatedOver.body.message, /Insufficient balance/i);
  });

  it('7. Adding a VALID backdated transaction updates subsequent historical balances', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        type: 'expense',
        amount: 150,
        reason: 'Tea and snacks',
        category: 'Food',
        date: '2026-12-22',
        time: '17:00',
      });
    assert.equal(res.status, 201);
    assert.equal(res.body.balanceSummary.currentBalance, 8500);

    // 23 Dec 2026 opening should now be 4850, closing 7000
    const dec23 = await request(app)
      .get('/api/transactions?date=2026-12-23')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(dec23.body.daySummary.openingBalance, 4850);
    assert.equal(dec23.body.daySummary.closingBalance, 7000);
  });

  it('8. Enforces strict per-user data isolation', async () => {
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Priya Verma',
      email: 'priya@example.com',
      password: 'password123',
      initialBalance: 1000,
    });
    assert.equal(regB.status, 201);
    tokenB = regB.body.token;

    const listB = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(listB.status, 200);
    assert.equal(listB.body.transactions.length, 0);

    const peekA = await request(app)
      .get(`/api/transactions/${txDec23IncomeId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(peekA.status, 404);

    const delA = await request(app)
      .delete(`/api/transactions/${txDec23ExpenseId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(delA.status, 404);
  });

  it('9. Supports search, filtering, sorting, and pagination', async () => {
    const searchRes = await request(app)
      .get('/api/transactions?search=grocery')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.transactions.length, 1);
    assert.equal(searchRes.body.transactions[0].reason, 'Grocery shopping');

    const foodRes = await request(app)
      .get('/api/transactions?type=expense&category=Food&sort=oldest&page=1&limit=2')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(foodRes.status, 200);
    assert.equal(foodRes.body.transactions.length, 2);
    assert.equal(foodRes.body.pagination.total, 3);
    assert.equal(foodRes.body.pagination.totalPages, 2);
    assert.equal(foodRes.body.transactions[0].reason, 'Tea and snacks');
  });

  it('10. Edits and deletes transactions and recalculates balances accurately', async () => {
    const editRes = await request(app)
      .put(`/api/transactions/${txDec23ExpenseId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ amount: 1000, reason: 'Grocery & fruits' });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.transaction.amount, 1000);
    assert.equal(editRes.body.balanceSummary.currentBalance, 8350);

    const delRes = await request(app)
      .delete(`/api/transactions/${txJan01ExpenseId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.balanceSummary.currentBalance, 8850);
  });

  it('11. Generates accurate dashboard summary and daily/weekly/monthly reports', async () => {
    const dash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.timezone, 'Asia/Kolkata');
    assert.equal(dash.body.balance.currentBalance, 8850);
    assert.equal(dash.body.charts.daily.length, 14);
    assert.equal(dash.body.charts.monthly.length, 6);

    const daily = await request(app)
      .get('/api/reports/daily?date=2026-12-23')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(daily.status, 200);
    assert.equal(daily.body.summary.openingBalance, 4850);
    assert.equal(daily.body.summary.totalIncome, 3000);
    assert.equal(daily.body.summary.totalExpense, 1000);
    assert.equal(daily.body.summary.closingBalance, 6850);

    const weekly = await request(app)
      .get('/api/reports/weekly?date=2026-12-23')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(weekly.status, 200);
    assert.equal(weekly.body.startDate, '2026-12-21');
    assert.equal(weekly.body.endDate, '2026-12-27');
    assert.equal(weekly.body.dailyBreakdown.length, 7);
    assert.equal(weekly.body.summary.closingBalance, 6850);

    const monthly = await request(app)
      .get('/api/reports/monthly?month=2026-12')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(monthly.status, 200);
    assert.equal(monthly.body.daysInMonth, 31);
    assert.equal(monthly.body.summary.totalIncome, 3000);
    assert.equal(monthly.body.summary.totalExpense, 1150);
    assert.equal(monthly.body.summary.closingBalance, 6850);
    assert.equal(monthly.body.categoryBreakdown[0].category, 'Food');
    assert.equal(monthly.body.categoryBreakdown[0].percentage, 100);
  });

  it('12. Updates profile and initial balance with server-side validation', async () => {
    const profile = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Aarav S.', currency: 'USD', theme: 'dark' });
    assert.equal(profile.status, 200);
    assert.equal(profile.body.user.name, 'Aarav S.');
    assert.equal(profile.body.user.currency, 'USD');
    assert.equal(profile.body.user.theme, 'dark');

    const badInit = await request(app)
      .put('/api/auth/initial-balance')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ initialBalance: -100 });
    assert.equal(badInit.status, 400);

    // Lowering initial balance from 5000 to 0 would make 2026-12-22 expense of 150 invalid!
    const tooLow = await request(app)
      .put('/api/auth/initial-balance')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ initialBalance: 0 });
    assert.equal(tooLow.status, 400);

    const goodInit = await request(app)
      .put('/api/auth/initial-balance')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ initialBalance: 6000 });
    assert.equal(goodInit.status, 200);
    assert.equal(goodInit.body.user.balanceSummary.currentBalance, 9850);
  });
});
