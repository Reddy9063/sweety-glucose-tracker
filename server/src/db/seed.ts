import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { getTodayDateString, subtractDays } from '../utils/date.js';
import { runMigrations } from './migrate.js';
import { closePool, pool } from './pool.js';

const DEMO_EMAIL = 'demo@sweety.example';
const DEMO_PASSWORD = 'DemoUser123!';
const DEMO_NAME = 'Maya Patel (Demo)';

const TIME_SLOTS = ['FASTING', 'BEFORE_LUNCH', 'BEFORE_DINNER', 'BEDTIME'] as const;

const SLOT_BASELINES: Record<(typeof TIME_SLOTS)[number], number> = {
  FASTING: 96,
  BEFORE_LUNCH: 112,
  BEFORE_DINNER: 118,
  BEDTIME: 108,
};

const SAMPLE_NOTES: string[] = [
  'Morning walk before logging.',
  'Had oatmeal and berries.',
  'Light lunch salad and soup.',
  'Balanced dinner after evening stroll.',
  'Slept well, feeling rested.',
  'Busy afternoon meeting before meal.',
  'Hydrated well throughout the day.',
  'Quick check after travel.',
];

// Deterministic pseudo-random helper so seeded synthetic data is reproducible
function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export async function seedDatabase(): Promise<void> {
  await runMigrations();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const userResult = await pool.query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [DEMO_NAME, DEMO_EMAIL, passwordHash],
  );
  const userId = userResult.rows[0]!.id;

  const today = getTodayDateString(env.APP_TIMEZONE);
  let inserted = 0;

  // Populate 65 days of realistic synthetic readings so daily, MTD, and previous-month reports are rich
  for (let daysAgo = 64; daysAgo >= 0; daysAgo -= 1) {
    const readingDate = subtractDays(today, daysAgo);

    for (let slotIndex = 0; slotIndex < TIME_SLOTS.length; slotIndex += 1) {
      const slot = TIME_SLOTS[slotIndex]!;
      const rand = pseudoRandom(daysAgo * 17 + slotIndex * 31 + 7);

      // Leave 2 slots empty today so reviewers immediately see both recorded and empty states
      if (daysAgo === 0 && (slot === 'BEFORE_DINNER' || slot === 'BEDTIME')) {
        continue;
      }

      // Occasionally leave a past slot unlogged (~12% skip rate) for realistic charts
      if (daysAgo > 0 && rand < 0.12) {
        continue;
      }

      const seasonalDrift = Math.round(Math.sin(daysAgo / 7) * 6);
      const jitter = Math.round((pseudoRandom(daysAgo * 43 + slotIndex * 11) - 0.5) * 26);
      const value = Math.min(600, Math.max(20, SLOT_BASELINES[slot] + seasonalDrift + jitter));

      const noteRand = pseudoRandom(daysAgo * 13 + slotIndex * 5);
      const note =
        noteRand > 0.72
          ? SAMPLE_NOTES[Math.floor(noteRand * SAMPLE_NOTES.length) % SAMPLE_NOTES.length]!
          : null;

      const res = await pool.query(
        `INSERT INTO glucose_readings (user_id, reading_date, time_slot, value_mg_dl, notes)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING`,
        [userId, readingDate, slot, value, note],
      );
      inserted += res.rowCount ?? 0;
    }
  }

  console.log(`Seed complete for synthetic demo user: ${DEMO_EMAIL}`);
  console.log(`Demo password: ${DEMO_PASSWORD}`);
  console.log(`New readings inserted: ${inserted}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  seedDatabase()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
