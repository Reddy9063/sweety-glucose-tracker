import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { pool } from '../src/db/pool.js';
import { getTodayDateString, subtractDays } from '../src/utils/date.js';
import { resetDatabase } from './setup.js';

const app = createApp();

async function registerUser(email: string, name: string) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return { token: res.body.token as string, user: res.body.user as { id: string } };
}

describe('Readings CRUD, Validation, Concurrency & Isolation API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('supports create, read, ordered 4-slot daily view, PUT/PATCH update, and delete', async () => {
    const { token } = await registerUser('owner@example.com', 'Owner User');
    const today = getTodayDateString(env.APP_TIMEZONE);

    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        readingDate: today,
        timeSlot: 'MORNING_FASTING',
        valueMgDl: 98,
        notes: 'Morning check',
      });
    expect(created.status).toBe(201);
    const id = created.body.reading.id as string;
    expect(created.body.reading.valueMgDl).toBe(98);

    const daily = await request(app)
      .get(`/api/readings/date/${today}`)
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(200);
    expect(daily.body.completedCount).toBe(1);
    expect(daily.body.slots.map((s: { timeSlot: string }) => s.timeSlot)).toEqual([
      'MORNING_FASTING',
      'AFTER_BREAKFAST',
      'AFTER_LUNCH',
      'AFTER_DINNER',
    ]);
    expect(daily.body.slots.map((s: { label: string }) => s.label)).toEqual([
      'Morning (fasting)',
      'After breakfast',
      'After lunch',
      'After dinner',
    ]);

    // Update via PUT
    const updatedPut = await request(app)
      .put(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ valueMgDl: 102, notes: '' });
    expect(updatedPut.status).toBe(200);
    expect(updatedPut.body.reading.valueMgDl).toBe(102);
    expect(updatedPut.body.reading.notes).toBeNull();

    // Update via PATCH (editing same slot should NOT trigger duplicate error)
    const updatedPatch = await request(app)
      .patch(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ timeSlot: 'MORNING_FASTING', valueMgDl: 105 });
    expect(updatedPatch.status).toBe(200);
    expect(updatedPatch.body.reading.valueMgDl).toBe(105);

    const deleted = await request(app)
      .delete(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted).toBe(true);

    const afterDelete = await request(app)
      .get(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(afterDelete.status).toBe(404);
  });

  it('enforces exact 40-600 whole-number glucose validation on POST, PUT, and PATCH', async () => {
    const { token } = await registerUser('bounds@example.com', 'Boundary Tester');
    const today = getTodayDateString(env.APP_TIMEZONE);

    // Valid boundaries: 40, 41, 599, 600
    const validCases = [
      { timeSlot: 'MORNING_FASTING', valueMgDl: 40 },
      { timeSlot: 'AFTER_BREAKFAST', valueMgDl: 41 },
      { timeSlot: 'AFTER_LUNCH', valueMgDl: 599 },
      { timeSlot: 'AFTER_DINNER', valueMgDl: 600 },
    ];
    let firstId = '';
    for (const tc of validCases) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ readingDate: today, ...tc });
      expect(res.status).toBe(201);
      if (!firstId) firstId = res.body.reading.id;
    }

    // Empty / missing / null / blank -> "Please enter a glucose value."
    const emptyCases: Array<Record<string, unknown>> = [
      { readingDate: subtractDays(today, 1), timeSlot: 'MORNING_FASTING' },
      { readingDate: subtractDays(today, 1), timeSlot: 'MORNING_FASTING', valueMgDl: null },
      { readingDate: subtractDays(today, 1), timeSlot: 'MORNING_FASTING', valueMgDl: '' },
      { readingDate: subtractDays(today, 1), timeSlot: 'MORNING_FASTING', valueMgDl: '   ' },
    ];
    for (const payload of emptyCases) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe('Please enter a glucose value.');
    }

    // Invalid numbers & strings -> "Value must be between 40 and 600 mg/dl."
    const invalidValues: unknown[] = [39, 601, 0, -100, 5000, 40.5, 599.9, 'abc', '100', true, {}];
    for (const badVal of invalidValues) {
      const postRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          readingDate: subtractDays(today, 1),
          timeSlot: 'MORNING_FASTING',
          valueMgDl: badVal,
        });
      expect(postRes.status).toBe(400);
      expect(postRes.body.error.message).toBe('Value must be between 40 and 600 mg/dl.');

      const putRes = await request(app)
        .put(`/api/readings/${firstId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ valueMgDl: badVal });
      expect(putRes.status).toBe(400);
      expect(putRes.body.error.message).toBe('Value must be between 40 and 600 mg/dl.');

      const patchRes = await request(app)
        .patch(`/api/readings/${firstId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ valueMgDl: badVal });
      expect(patchRes.status).toBe(400);
      expect(patchRes.body.error.message).toBe('Value must be between 40 and 600 mg/dl.');
    }

    // Editing an existing reading when all 4 slots are already occupied must succeed
    const editFullDay = await request(app)
      .put(`/api/readings/${firstId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ valueMgDl: 42 });
    expect(editFullDay.status).toBe(200);
    expect(editFullDay.body.reading.valueMgDl).toBe(42);
  });

  it('rejects obsolete and invalid time slots at the API', async () => {
    const { token } = await registerUser('slots@example.com', 'Slot Tester');
    const today = getTodayDateString(env.APP_TIMEZONE);

    for (const badSlot of ['FASTING', 'BEFORE_LUNCH', 'BEFORE_DINNER', 'BEDTIME', 'MIDNIGHT', '']) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ readingDate: today, timeSlot: badSlot, valueMgDl: 110 });
      expect(res.status).toBe(400);
    }
  });

  it('returns exact duplicate-slot, daily-limit, and future-date error messages', async () => {
    const { token } = await registerUser('rules@example.com', 'Rules Tester');
    const today = getTodayDateString(env.APP_TIMEZONE);

    // Future date
    const future = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: '2099-01-01', timeSlot: 'AFTER_LUNCH', valueMgDl: 120 });
    expect(future.status).toBe(400);
    expect(future.body.error.message).toBe('Date cannot be in the future.');

    // Invalid calendar date
    const badDate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: '2025-02-29', timeSlot: 'AFTER_LUNCH', valueMgDl: 120 });
    expect(badDate.status).toBe(400);

    // Duplicate slot message for After lunch
    const first = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'AFTER_LUNCH', valueMgDl: 128 });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'AFTER_LUNCH', valueMgDl: 132 });
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toBe('You already have an After lunch reading for this date.');

    // Duplicate when editing another reading into an occupied slot
    const morning = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'MORNING_FASTING', valueMgDl: 94 });
    const dupEdit = await request(app)
      .put(`/api/readings/${morning.body.reading.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ timeSlot: 'AFTER_LUNCH' });
    expect(dupEdit.status).toBe(409);
    expect(dupEdit.body.error.message).toBe('You already have an After lunch reading for this date.');

    // Fill remaining 2 slots (total 4 for today)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'AFTER_BREAKFAST', valueMgDl: 130 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'AFTER_DINNER', valueMgDl: 122 });

    // 5th reading on the same day -> exact max-4 message
    const fifth = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'AFTER_LUNCH', valueMgDl: 119 });
    expect(fifth.status).toBe(409);
    expect(fifth.body.error.code).toBe('MAX_DAILY_READINGS');
    expect(fifth.body.error.message).toBe('You can add only 4 readings per day.');
  });

  it('handles concurrent duplicate POST requests atomically without 500 errors', async () => {
    const { token } = await registerUser('race@example.com', 'Race Tester');
    const today = getTodayDateString(env.APP_TIMEZONE);

    const results = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${token}`)
          .send({ readingDate: today, timeSlot: 'AFTER_LUNCH', valueMgDl: 115 + idx }),
      ),
    );

    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(4);
    for (const c of conflicts) {
      expect(c.body.error.message).toBe('You already have an After lunch reading for this date.');
    }
  });

  it('enforces PostgreSQL CHECK constraints directly at the database layer', async () => {
    const { user } = await registerUser('dbchk@example.com', 'DB Check');
    const today = getTodayDateString(env.APP_TIMEZONE);

    await expect(
      pool.query(
        'INSERT INTO glucose_readings (user_id, reading_date, time_slot, value_mg_dl) VALUES ($1, $2, $3, $4)',
        [user.id, today, 'MORNING_FASTING', 39],
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      pool.query(
        'INSERT INTO glucose_readings (user_id, reading_date, time_slot, value_mg_dl) VALUES ($1, $2, $3, $4)',
        [user.id, today, 'MORNING_FASTING', 601],
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      pool.query(
        'INSERT INTO glucose_readings (user_id, reading_date, time_slot, value_mg_dl) VALUES ($1, $2, $3, $4)',
        [user.id, today, 'FASTING', 100],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('strictly isolates readings between different users', async () => {
    const userA = await registerUser('a@example.com', 'User A');
    const userB = await registerUser('b@example.com', 'User B');
    const today = getTodayDateString(env.APP_TIMEZONE);

    const createdA = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ readingDate: today, timeSlot: 'MORNING_FASTING', valueMgDl: 94 });
    const idA = createdA.body.reading.id as string;

    const createdB = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ readingDate: today, timeSlot: 'MORNING_FASTING', valueMgDl: 130 });
    expect(createdB.status).toBe(201);

    expect(
      (await request(app).get(`/api/readings/${idA}`).set('Authorization', `Bearer ${userB.token}`))
        .status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .put(`/api/readings/${idA}`)
          .set('Authorization', `Bearer ${userB.token}`)
          .send({ valueMgDl: 200 })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .patch(`/api/readings/${idA}`)
          .set('Authorization', `Bearer ${userB.token}`)
          .send({ valueMgDl: 200 })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/readings/${idA}`)
          .set('Authorization', `Bearer ${userB.token}`)
      ).status,
    ).toBe(404);

    const listB = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.body.readings).toHaveLength(1);
    expect(listB.body.readings[0].valueMgDl).toBe(130);
  });

  it('filters, sorts, and exports CSV safely (formula injection neutralized)', async () => {
    const { token } = await registerUser('export@example.com', 'Exporter');
    const today = getTodayDateString(env.APP_TIMEZONE);
    const yesterday = subtractDays(today, 1);

    await request(app).post('/api/readings').set('Authorization', `Bearer ${token}`).send({
      readingDate: yesterday,
      timeSlot: 'MORNING_FASTING',
      valueMgDl: 90,
      notes: '=SUM(A1:A2)',
    });
    await request(app).post('/api/readings').set('Authorization', `Bearer ${token}`).send({
      readingDate: today,
      timeSlot: 'AFTER_DINNER',
      valueMgDl: 140,
      notes: 'After pasta',
    });

    const filtered = await request(app)
      .get('/api/readings')
      .query({ slot: 'AFTER_DINNER', search: 'pasta', sort: 'highest' })
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.readings).toHaveLength(1);
    expect(filtered.body.readings[0].valueMgDl).toBe(140);

    const csv = await request(app)
      .get('/api/readings/export')
      .set('Authorization', `Bearer ${token}`);
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain("'=SUM(A1:A2)");
  });
});
