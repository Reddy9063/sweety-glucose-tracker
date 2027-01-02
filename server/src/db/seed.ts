import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { GLUCOSE_MAX, GLUCOSE_MIN, TIME_SLOTS, type TimeSlot } from '../types/domain.js';
import { getTodayDateString, subtractDays } from '../utils/date.js';
import { runMigrations } from './migrate.js';
import { closePool, pool } from './pool.js';

const DEMO_EMAIL = 'demo@sweety.example';
const DEMO_PASSWORD = 'DemoUser123!';
const DEMO_NAME = 'Maya Patel (Demo)';

const SLOT_BASELINES: Record<TimeSlot, number> = {
  MORNING_FASTING: 96,
  AFTER_BREAKFAST: 132,
  AFTER_LUNCH: 126,
  AFTER_DINNER: 120,
};

const SAMPLE_NOTES: string[] = [
  'Morning walk before logging.',
  'Oatmeal and berries for breakfast.',
  'Light lunch salad and soup.',
  'Balanced dinner after evening stroll.',
  'Slept well, feeling rested.',
  'Busy afternoon meeting after lunch.',
  'Hydrated well throughout the day.',
  'Quick check after travel.',
];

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

  for (let daysAgo = 64; daysAgo >= 0; daysAgo -= 1) {
    const readingDate = subtractDays(today, daysAgo);

    for (let slotIndex = 0; slotIndex < TIME_SLOTS.length; slotIndex += 1) {
      const slot = TIME_SLOTS[slotIndex]!;
      const rand = pseudoRandom(daysAgo * 17 + slotIndex * 31 + 7);

      // Leave 2 slots empty today so reviewers immediately see both recorded and empty states
      if (daysAgo === 0 && (slot === 'AFTER_LUNCH' || slot === 'AFTER_DINNER')) {
        continue;
      }

      if (daysAgo > 0 && rand < 0.12) {
        continue;
      }

      const seasonalDrift = Math.round(Math.sin(daysAgo / 7) * 6);
      const jitter = Math.round((pseudoRandom(daysAgo * 43 + slotIndex * 11) - 0.5) * 26);
      const value = Math.min(
        GLUCOSE_MAX,
        Math.max(GLUCOSE_MIN, SLOT_BASELINES[slot] + seasonalDrift + jitter),
      );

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
