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

  it('computes daily, MTD (excluding later dates), and previous calendar month for 2026-10-15', async () => {
    const token = await registerUser('oct@example.com', 'Oct User');
    const otherToken = await registerUser('other@example.com', 'Other User');

    const rows = [
      // August 2026 — must be excluded from Sep monthly report
      { readingDate: '2026-08-31', timeSlot: 'MORNING_FASTING', valueMgDl: 400 },
      // September 2026 — both bounds included in previous calendar month report
      { readingDate: '2026-09-01', timeSlot: 'MORNING_FASTING', valueMgDl: 90 },
      { readingDate: '2026-09-30', timeSlot: 'AFTER_DINNER', valueMgDl: 112 },
      // October 2026 MTD (1..15) — both bounds included
      { readingDate: '2026-10-01', timeSlot: 'MORNING_FASTING', valueMgDl: 100 },
      { readingDate: '2026-10-15', timeSlot: 'MORNING_FASTING', valueMgDl: 102 },
      { readingDate: '2026-10-15', timeSlot: 'AFTER_BREAKFAST', valueMgDl: 118 },
      { readingDate: '2026-10-15', timeSlot: 'AFTER_LUNCH', valueMgDl: 141 },
      // October 16 — later than asOf, MUST be excluded from MTD!
      { readingDate: '2026-10-16', timeSlot: 'MORNING_FASTING', valueMgDl: 550 },
    ];

    let createdOct15LunchId = '';
    for (const row of rows) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send(row);
      expect(res.status).toBe(201);
      if (row.readingDate === '2026-10-15' && row.timeSlot === 'AFTER_LUNCH') {
        createdOct15LunchId = res.body.reading.id;
      }
    }

    // Outlier for User B must never bleed into User A's reports
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ readingDate: '2026-10-15', timeSlot: 'MORNING_FASTING', valueMgDl: 600 });

    // Daily: 2026-10-15 only -> avg = (102+118+141)/3 = 120.333... -> 120.3
    const daily = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(200);
    expect(daily.body.report.startDate).toBe('2026-10-15');
    expect(daily.body.report.endDate).toBe('2026-10-15');
    expect(daily.body.report.metrics).toEqual({
      average: 120.3,
      lowest: 102,
      highest: 141,
      count: 3,
    });
    expect(daily.body.report.readings).toHaveLength(3);

    // MTD: 2026-10-01 .. 2026-10-15 (excludes 2026-10-16!) -> avg = (100+102+118+141)/4 = 115.25 -> 115.3
    const mtd = await request(app)
      .get('/api/reports/month-to-date?asOf=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(mtd.status).toBe(200);
    expect(mtd.body.report.startDate).toBe('2026-10-01');
    expect(mtd.body.report.endDate).toBe('2026-10-15');
    expect(mtd.body.report.metrics).toEqual({
      average: 115.3,
      lowest: 100,
      highest: 141,
      count: 4,
    });
    expect(mtd.body.report.trend).toHaveLength(15);

    // Previous calendar month: 2026-09-01 .. 2026-09-30 (excludes Aug 31 and Oct 1)
    const prev = await request(app)
      .get('/api/reports/previous-month?asOf=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(prev.status).toBe(200);
    expect(prev.body.report.startDate).toBe('2026-09-01');
    expect(prev.body.report.endDate).toBe('2026-09-30');
    expect(prev.body.report.metrics).toEqual({
      average: 101,
      lowest: 90,
      highest: 112,
      count: 2,
    });
    expect(prev.body.report.trend).toHaveLength(30);

    // Recalculation after edit (141 -> 120): (102+118+120)/3 = 113.3
    await request(app)
      .put(`/api/readings/${createdOct15LunchId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ valueMgDl: 120 });
    const dailyAfterEdit = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(dailyAfterEdit.body.report.metrics).toEqual({
      average: 113.3,
      lowest: 102,
      highest: 120,
      count: 3,
    });

    // Recalculation after delete: (102+118)/2 = 110
    await request(app)
      .delete(`/api/readings/${createdOct15LunchId}`)
      .set('Authorization', `Bearer ${token}`);
    const dailyAfterDelete = await request(app)
      .get('/api/reports/daily?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(dailyAfterDelete.body.report.metrics).toEqual({
      average: 110,
      lowest: 102,
      highest: 118,
      count: 2,
    });
  });

  it('handles Jan 1 year rollover and leap/non-leap February previous-month bounds', async () => {
    const token = await registerUser('leap@example.com', 'Leap User');

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: '2025-12-31', timeSlot: 'AFTER_DINNER', valueMgDl: 124 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: '2024-02-29', timeSlot: 'MORNING_FASTING', valueMgDl: 95 });

    const janPrev = await request(app)
      .get('/api/reports/previous-month?asOf=2026-01-01')
      .set('Authorization', `Bearer ${token}`);
    expect(janPrev.body.report.startDate).toBe('2025-12-01');
    expect(janPrev.body.report.endDate).toBe('2025-12-31');
    expect(janPrev.body.report.metrics.count).toBe(1);

    const leapPrev = await request(app)
      .get('/api/reports/previous-month?asOf=2024-03-10')
      .set('Authorization', `Bearer ${token}`);
    expect(leapPrev.body.report.startDate).toBe('2024-02-01');
    expect(leapPrev.body.report.endDate).toBe('2024-02-29');
    expect(leapPrev.body.report.metrics.count).toBe(1);

    const nonLeapPrev = await request(app)
      .get('/api/reports/previous-month?asOf=2025-03-10')
      .set('Authorization', `Bearer ${token}`);
    expect(nonLeapPrev.body.report.startDate).toBe('2025-02-01');
    expect(nonLeapPrev.body.report.endDate).toBe('2025-02-28');
    expect(nonLeapPrev.body.report.metrics.count).toBe(0);
  });

  it('returns null summary stats (never NaN or 0 average) for empty periods', async () => {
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

  it('rejects future reference dates with exact message', async () => {
    const token = await registerUser('future@example.com', 'Future User');

    for (const path of [
      '/api/reports/daily?date=2099-05-01',
      '/api/reports/month-to-date?asOf=2099-05-01',
      '/api/reports/previous-month?asOf=2099-05-01',
    ]) {
      const res = await request(app).get(path).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Date cannot be in the future.');
    }
  });
});
