import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './setup.js';

const app = createApp();

async function registerUser(email: string, name: string) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return res.body.token as string;
}

describe('Reports API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('computes daily, month-to-date, and previous-calendar-month reports across year boundary', async () => {
    const token = await registerUser('reports@example.com', 'Report User');
    const otherToken = await registerUser('other@example.com', 'Other User');

    const seed = [
      // December 2025 (previous calendar month when asOf = 2026-01-10)
      { readingDate: '2025-12-01', timeSlot: 'FASTING', valueMgDl: 90 },
      { readingDate: '2025-12-31', timeSlot: 'BEDTIME', valueMgDl: 110 },
      // January 2026 (month-to-date when asOf = 2026-01-10)
      { readingDate: '2026-01-01', timeSlot: 'FASTING', valueMgDl: 100 },
      { readingDate: '2026-01-10', timeSlot: 'FASTING', valueMgDl: 102 },
      { readingDate: '2026-01-10', timeSlot: 'BEFORE_LUNCH', valueMgDl: 118 },
      { readingDate: '2026-01-10', timeSlot: 'BEFORE_DINNER', valueMgDl: 140 },
    ];

    for (const row of seed) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send(row);
      expect(res.status).toBe(201);
    }

    // Add an outlier for another user to verify isolation
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ readingDate: '2026-01-10', timeSlot: 'FASTING', valueMgDl: 500 });

    // Daily report for 2026-01-10
    const daily = await request(app)
      .get('/api/reports/daily?date=2026-01-10')
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(200);
    expect(daily.body.report.startDate).toBe('2026-01-10');
    expect(daily.body.report.endDate).toBe('2026-01-10');
    expect(daily.body.report.metrics).toEqual({
      average: 120,
      lowest: 102,
      highest: 140,
      count: 3,
    });
    expect(daily.body.report.readings).toHaveLength(3);

    // Month-to-date report as of 2026-01-10 (Jan 1..Jan 10)
    const mtd = await request(app)
      .get('/api/reports/month-to-date?asOf=2026-01-10')
      .set('Authorization', `Bearer ${token}`);
    expect(mtd.status).toBe(200);
    expect(mtd.body.report.startDate).toBe('2026-01-01');
    expect(mtd.body.report.endDate).toBe('2026-01-10');
    expect(mtd.body.report.metrics).toEqual({
      average: 115,
      lowest: 100,
      highest: 140,
      count: 4,
    });
    expect(mtd.body.report.trend).toHaveLength(10);

    // Previous calendar month report as of 2026-01-10 (full Dec 2025)
    const prev = await request(app)
      .get('/api/reports/previous-month?asOf=2026-01-10')
      .set('Authorization', `Bearer ${token}`);
    expect(prev.status).toBe(200);
    expect(prev.body.report.startDate).toBe('2025-12-01');
    expect(prev.body.report.endDate).toBe('2025-12-31');
    expect(prev.body.report.metrics).toEqual({
      average: 100,
      lowest: 90,
      highest: 110,
      count: 2,
    });
    expect(prev.body.report.trend).toHaveLength(31);
  });

  it('returns null summary stats for empty report periods', async () => {
    const token = await registerUser('empty@example.com', 'Empty User');

    const daily = await request(app)
      .get('/api/reports/daily?date=2026-02-15')
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(200);
    expect(daily.body.report.metrics).toEqual({
      average: null,
      lowest: null,
      highest: null,
      count: 0,
    });
  });

  it('rejects future reference dates on all report endpoints', async () => {
    const token = await registerUser('future@example.com', 'Future User');

    const daily = await request(app)
      .get('/api/reports/daily?date=2099-05-01')
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(400);

    const mtd = await request(app)
      .get('/api/reports/month-to-date?asOf=2099-05-01')
      .set('Authorization', `Bearer ${token}`);
    expect(mtd.status).toBe(400);

    const prev = await request(app)
      .get('/api/reports/previous-month?asOf=2099-05-01')
      .set('Authorization', `Bearer ${token}`);
    expect(prev.status).toBe(400);
  });
});
