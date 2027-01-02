import pg from 'pg';
import { env } from '../config/env.js';

const { Pool, types } = pg;

// Keep PostgreSQL DATE (OID 1082) as raw 'YYYY-MM-DD' strings to prevent timezone shifting.
types.setTypeParser(1082, (value: string) => value);

export const pool = new Pool({
  // Use pooled connection string in serverless environments when available
  connectionString: process.env.DATABASE_URL_POOLED ?? env.DATABASE_URL,
  max: process.env.VERCEL ? 5 : 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
