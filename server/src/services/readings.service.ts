import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  formatDuplicateSlotMessage,
  MAX_READINGS_PER_DAY,
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  type DailySlotEntry,
  type GlucoseReading,
  type TimeSlot,
} from '../types/domain.js';
import { getTodayDateString, isFutureDate } from '../utils/date.js';
import type {
  CreateReadingInput,
  ListReadingsQuery,
  UpdateReadingInput,
} from '../validators/readings.schema.js';

interface ReadingRow {
  id: string;
  reading_date: string;
  time_slot: TimeSlot;
  value_mg_dl: number;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

const SLOT_ORDER_SQL = `
  CASE time_slot
    WHEN 'MORNING_FASTING' THEN 1
    WHEN 'AFTER_BREAKFAST' THEN 2
    WHEN 'AFTER_LUNCH' THEN 3
    WHEN 'AFTER_DINNER' THEN 4
  END
`;

export function mapReading(row: ReadingRow): GlucoseReading {
  return {
    id: row.id,
    readingDate: row.reading_date,
    timeSlot: row.time_slot,
    valueMgDl: row.value_mg_dl,
    notes: row.notes,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

function assertNotFutureDate(readingDate: string): void {
  const today = getTodayDateString(env.APP_TIMEZONE);
  if (isFutureDate(readingDate, today)) {
    throw new AppError(400, 'FUTURE_DATE_NOT_ALLOWED', 'Date cannot be in the future.');
  }
}

function mapWriteError(error: unknown, timeSlot: TimeSlot): never {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const pgErr = error as { code?: string; message?: string };
    if (pgErr.code === '23505') {
      throw new AppError(409, 'DUPLICATE_SLOT', formatDuplicateSlotMessage(timeSlot));
    }
    if (pgErr.code === 'P0001' && pgErr.message?.includes('MAX_DAILY_READINGS_EXCEEDED')) {
      throw new AppError(409, 'MAX_DAILY_READINGS', 'You can add only 4 readings per day.');
    }
  }
  throw error;
}

function buildFilterClauses(
  userId: string,
  filters: Pick<ListReadingsQuery, 'date' | 'from' | 'to' | 'slot' | 'search'>,
): { whereSql: string; params: unknown[] } {
  const conditions: string[] = ['user_id = $1'];
  const params: unknown[] = [userId];

  if (filters.date) {
    params.push(filters.date);
    conditions.push(`reading_date = $${params.length}`);
  }
  if (filters.from) {
    params.push(filters.from);
    conditions.push(`reading_date >= $${params.length}`);
  }
  if (filters.to) {
    params.push(filters.to);
    conditions.push(`reading_date <= $${params.length}`);
  }
  if (filters.slot) {
    params.push(filters.slot);
    conditions.push(`time_slot = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(COALESCE(notes, '') ILIKE $${idx} OR CAST(value_mg_dl AS TEXT) LIKE $${idx} OR reading_date::TEXT LIKE $${idx})`,
    );
  }

  return {
    whereSql: conditions.join(' AND '),
    params,
  };
}

export async function listReadings(
  userId: string,
  query: ListReadingsQuery,
): Promise<{
  readings: GlucoseReading[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  if (query.from && query.to && query.from > query.to) {
    throw new AppError(
      400,
      'INVALID_DATE_RANGE',
      'Start date ("from") must be on or before end date ("to").',
    );
  }

  const { whereSql, params } = buildFilterClauses(userId, query);

  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::TEXT AS total FROM glucose_readings WHERE ${whereSql}`,
    params,
  );
  const total = Number(countResult.rows[0]?.total ?? 0);
  const offset = (query.page - 1) * query.limit;

  const orderBy =
    query.sort === 'oldest'
      ? `reading_date ASC, ${SLOT_ORDER_SQL} ASC`
      : query.sort === 'highest'
        ? `value_mg_dl DESC, reading_date DESC, ${SLOT_ORDER_SQL} ASC`
        : query.sort === 'lowest'
          ? `value_mg_dl ASC, reading_date DESC, ${SLOT_ORDER_SQL} ASC`
          : `reading_date DESC, ${SLOT_ORDER_SQL} ASC`;

  const dataParams = [...params, query.limit, offset];
  const dataResult = await pool.query<ReadingRow>(
    `SELECT id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at
     FROM glucose_readings
     WHERE ${whereSql}
     ORDER BY ${orderBy}
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams,
  );

  return {
    readings: dataResult.rows.map(mapReading),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 1 : Math.ceil(total / query.limit),
    },
  };
}

export async function getReadingsByDate(
  userId: string,
  date: string,
): Promise<{ date: string; slots: DailySlotEntry[]; completedCount: number }> {
  const result = await pool.query<ReadingRow>(
    `SELECT id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at
     FROM glucose_readings
     WHERE user_id = $1 AND reading_date = $2
     ORDER BY ${SLOT_ORDER_SQL} ASC`,
    [userId, date],
  );

  const bySlot = new Map<TimeSlot, GlucoseReading>();
  for (const row of result.rows) {
    bySlot.set(row.time_slot, mapReading(row));
  }

  const slots: DailySlotEntry[] = TIME_SLOTS.map((slot) => ({
    timeSlot: slot,
    label: TIME_SLOT_LABELS[slot],
    reading: bySlot.get(slot) ?? null,
  }));

  return {
    date,
    slots,
    completedCount: bySlot.size,
  };
}

export async function getReadingById(userId: string, readingId: string): Promise<GlucoseReading> {
  const result = await pool.query<ReadingRow>(
    `SELECT id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at
     FROM glucose_readings
     WHERE id = $1 AND user_id = $2`,
    [readingId, userId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, 'READING_NOT_FOUND', 'Reading not found.');
  }
  return mapReading(row);
}

export async function createReading(
  userId: string,
  input: CreateReadingInput,
): Promise<GlucoseReading> {
  assertNotFutureDate(input.readingDate);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize concurrent inserts per (user, date) so daily limit and duplicate checks are atomic
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `${userId}:${input.readingDate}`,
    ]);

    const dayCountResult = await client.query<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date = $2`,
      [userId, input.readingDate],
    );
    const dayCount = Number(dayCountResult.rows[0]?.count ?? 0);
    if (dayCount >= MAX_READINGS_PER_DAY) {
      throw new AppError(409, 'MAX_DAILY_READINGS', 'You can add only 4 readings per day.');
    }

    const dupResult = await client.query<{ id: string }>(
      `SELECT id
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3`,
      [userId, input.readingDate, input.timeSlot],
    );
    if (dupResult.rowCount && dupResult.rowCount > 0) {
      throw new AppError(409, 'DUPLICATE_SLOT', formatDuplicateSlotMessage(input.timeSlot));
    }

    const result = await client.query<ReadingRow>(
      `INSERT INTO glucose_readings (user_id, reading_date, time_slot, value_mg_dl, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at`,
      [userId, input.readingDate, input.timeSlot, input.valueMgDl, input.notes],
    );

    await client.query('COMMIT');
    return mapReading(result.rows[0]!);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof AppError) throw error;
    mapWriteError(error, input.timeSlot);
  } finally {
    client.release();
  }
}

export async function updateReading(
  userId: string,
  readingId: string,
  input: UpdateReadingInput,
): Promise<GlucoseReading> {
  const client = await pool.connect();
  let nextSlot: TimeSlot = 'MORNING_FASTING';
  try {
    await client.query('BEGIN');

    const existingResult = await client.query<ReadingRow>(
      `SELECT id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at
       FROM glucose_readings
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [readingId, userId],
    );
    const existingRow = existingResult.rows[0];
    if (!existingRow) {
      throw new AppError(404, 'READING_NOT_FOUND', 'Reading not found.');
    }

    const nextDate = input.readingDate ?? existingRow.reading_date;
    nextSlot = input.timeSlot ?? existingRow.time_slot;
    const nextValue = input.valueMgDl ?? existingRow.value_mg_dl;
    const nextNotes = input.notes !== undefined ? input.notes : existingRow.notes;

    assertNotFutureDate(nextDate);

    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${userId}:${nextDate}`]);

    // Check max 4 per target date excluding the record being edited
    const dayCountResult = await client.query<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date = $2 AND id <> $3`,
      [userId, nextDate, readingId],
    );
    if (Number(dayCountResult.rows[0]?.count ?? 0) >= MAX_READINGS_PER_DAY) {
      throw new AppError(409, 'MAX_DAILY_READINGS', 'You can add only 4 readings per day.');
    }

    // Check duplicate slot excluding the record being edited
    const dupResult = await client.query<{ id: string }>(
      `SELECT id
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3 AND id <> $4`,
      [userId, nextDate, nextSlot, readingId],
    );
    if (dupResult.rowCount && dupResult.rowCount > 0) {
      throw new AppError(409, 'DUPLICATE_SLOT', formatDuplicateSlotMessage(nextSlot));
    }

    const result = await client.query<ReadingRow>(
      `UPDATE glucose_readings
       SET reading_date = $1,
           time_slot = $2,
           value_mg_dl = $3,
           notes = $4
       WHERE id = $5 AND user_id = $6
       RETURNING id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at`,
      [nextDate, nextSlot, nextValue, nextNotes, readingId, userId],
    );

    await client.query('COMMIT');
    return mapReading(result.rows[0]!);
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof AppError) throw error;
    mapWriteError(error, nextSlot);
  } finally {
    client.release();
  }
}

export async function deleteReading(userId: string, readingId: string): Promise<void> {
  const result = await pool.query(
    'DELETE FROM glucose_readings WHERE id = $1 AND user_id = $2',
    [readingId, userId],
  );
  if (!result.rowCount || result.rowCount === 0) {
    throw new AppError(404, 'READING_NOT_FOUND', 'Reading not found.');
  }
}

function escapeCsvCell(raw: string | number | null): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportReadingsCsv(
  userId: string,
  filters: Pick<ListReadingsQuery, 'date' | 'from' | 'to' | 'slot' | 'search'>,
): Promise<string> {
  if (filters.from && filters.to && filters.from > filters.to) {
    throw new AppError(
      400,
      'INVALID_DATE_RANGE',
      'Start date ("from") must be on or before end date ("to").',
    );
  }

  const { whereSql, params } = buildFilterClauses(userId, filters);
  const result = await pool.query<ReadingRow>(
    `SELECT id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at
     FROM glucose_readings
     WHERE ${whereSql}
     ORDER BY reading_date DESC, ${SLOT_ORDER_SQL} ASC`,
    params,
  );

  const header = 'date,time_slot,time_slot_label,value_mg_dl,notes';
  const rows = result.rows.map((row) =>
    [
      escapeCsvCell(row.reading_date),
      escapeCsvCell(row.time_slot),
      escapeCsvCell(TIME_SLOT_LABELS[row.time_slot]),
      escapeCsvCell(row.value_mg_dl),
      escapeCsvCell(row.notes),
    ].join(','),
  );

  return [header, ...rows].join('\n');
}
