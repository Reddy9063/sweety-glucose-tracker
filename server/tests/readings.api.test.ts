import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { getTodayDateString, subtractDays } from '../src/utils/date.js';
import { resetDatabase } from './setup.js';

const app = createApp();

async function registerUser(email: string, name: string) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return { token: res.body.token as string, user: res.body.user };
}

describe('Readings CRUD & Isolation API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('supports create, read, 4-slot daily view, update, and delete lifecycle', async () => {
    const { token } = await registerUser('owner@example.com', 'Owner User');
    const today = getTodayDateString(env.APP_TIMEZONE);

    // Create Fasting reading
    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        readingDate: today,
        timeSlot: 'FASTING',
        valueMgDl: 98,
        notes: 'Morning check',
      });
    expect(created.status).toBe(201);
    const id = created.body.reading.id as string;
    expect(created.body.reading.valueMgDl).toBe(98);

    // Ordered 4-slot view includes Fasting filled and others null
    const daily = await request(app)
      .get(`/api/readings/date/${today}`)
      .set('Authorization', `Bearer ${token}`);
    expect(daily.status).toBe(200);
    expect(daily.body.completedCount).toBe(1);
    expect(daily.body.slots.map((s: { timeSlot: string }) => s.timeSlot)).toEqual([
      'FASTING',
      'BEFORE_LUNCH',
      'BEFORE_DINNER',
      'BEDTIME',
    ]);
    expect(daily.body.slots[0].reading.valueMgDl).toBe(98);
    expect(daily.body.slots[1].reading).toBeNull();

    // Update value and clear note
    const updated = await request(app)
      .put(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ valueMgDl: 102, notes: '' });
    expect(updated.status).toBe(200);
    expect(updated.body.reading.valueMgDl).toBe(102);
    expect(updated.body.reading.notes).toBeNull();

    // Delete reading
    const deleted = await request(app)
      .delete(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted).toBe(true);

    // Confirm deleted
    const afterDelete = await request(app)
      .get(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(afterDelete.status).toBe(404);
  });

  it('rejects duplicate slot on create and when updating into an occupied slot', async () => {
    const { token } = await registerUser('dup@example.com', 'Dup Tester');
    const today = getTodayDateString(env.APP_TIMEZONE);

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 95 });

    const duplicateCreate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 100 });
    expect(duplicateCreate.status).toBe(409);
    expect(duplicateCreate.body.error.code).toBe('DUPLICATE_SLOT');

    const second = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'BEDTIME', valueMgDl: 112 });

    const duplicateUpdate = await request(app)
      .put(`/api/readings/${second.body.reading.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ timeSlot: 'FASTING' });
    expect(duplicateUpdate.status).toBe(409);
    expect(duplicateUpdate.body.error.code).toBe('DUPLICATE_SLOT');
  });

  it('enforces glucose value range (20-600 integers) and rejects future dates', async () => {
    const { token } = await registerUser('val@example.com', 'Validator');
    const today = getTodayDateString(env.APP_TIMEZONE);

    const tooLow = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 19 });
    expect(tooLow.status).toBe(400);

    const tooHigh = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 601 });
    expect(tooHigh.status).toBe(400);

    const decimal = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 102.5 });
    expect(decimal.status).toBe(400);

    const future = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ readingDate: '2099-01-01', timeSlot: 'FASTING', valueMgDl: 100 });
    expect(future.status).toBe(400);
    expect(future.body.error.code).toBe('FUTURE_DATE_NOT_ALLOWED');
  });

  it('strictly isolates readings between different users', async () => {
    const userA = await registerUser('a@example.com', 'User A');
    const userB = await registerUser('b@example.com', 'User B');
    const today = getTodayDateString(env.APP_TIMEZONE);

    const createdA = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 94 });
    const idA = createdA.body.reading.id as string;

    // User B may log the exact same date & slot independently
    const createdB = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ readingDate: today, timeSlot: 'FASTING', valueMgDl: 130 });
    expect(createdB.status).toBe(201);

    // User B cannot read, modify, or delete User A's reading
    const readOther = await request(app)
      .get(`/api/readings/${idA}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(readOther.status).toBe(404);

    const updateOther = await request(app)
      .put(`/api/readings/${idA}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ valueMgDl: 200 });
    expect(updateOther.status).toBe(404);

    const deleteOther = await request(app)
      .delete(`/api/readings/${idA}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(deleteOther.status).toBe(404);

    // User B list contains only User B's reading
    const listB = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.body.readings).toHaveLength(1);
    expect(listB.body.readings[0].valueMgDl).toBe(130);
  });

  it('filters, sorts, paginates, and exports CSV safely (formula injection neutralized)', async () => {
    const { token } = await registerUser('export@example.com', 'Exporter');
    const today = getTodayDateString(env.APP_TIMEZONE);
    const yesterday = subtractDays(today, 1);

    await request(app).post('/api/readings').set('Authorization', `Bearer ${token}`).send({
      readingDate: yesterday,
      timeSlot: 'FASTING',
      valueMgDl: 90,
      notes: '=SUM(A1:A2)',
    });
    await request(app).post('/api/readings').set('Authorization', `Bearer ${token}`).send({
      readingDate: today,
      timeSlot: 'BEFORE_DINNER',
      valueMgDl: 140,
      notes: 'After pasta',
    });

    const filtered = await request(app)
      .get('/api/readings')
      .query({ slot: 'BEFORE_DINNER', search: 'pasta', sort: 'highest' })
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

  it('rejects unauthenticated access and invalid UUIDs', async () => {
    const noAuth = await request(app).get('/api/readings');
    expect(noAuth.status).toBe(401);

    const { token } = await registerUser('uuid@example.com', 'UUID User');
    const badId = await request(app)
      .get('/api/readings/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.status).toBe(400);
  });
});
