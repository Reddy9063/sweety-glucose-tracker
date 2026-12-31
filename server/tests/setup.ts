import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
process.env.NODE_ENV = 'test';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be set to run backend tests.');
}

// Guard against accidentally wiping a non-test database
if (!process.env.TEST_DATABASE_URL.includes('_test')) {
  throw new Error('Refusing to run tests: TEST_DATABASE_URL must point to a *_test database.');
}

import { runMigrations } from '../src/db/migrate.js';
import { closePool, pool } from '../src/db/pool.js';

export async function resetDatabase(): Promise<void> {
  await pool.query('TRUNCATE TABLE glucose_readings, users RESTART IDENTITY CASCADE');
}

beforeAll(async () => {
  await runMigrations();
});

afterAll(async () => {
  await closePool();
});
