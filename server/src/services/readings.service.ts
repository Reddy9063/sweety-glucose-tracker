import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import {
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
    WHEN 'FASTING' THEN 1
    WHEN 'BEFORE_LUNCH' THEN 2
    WHEN 'BEFORE_DINNER' THEN 3
    WHEN 'BEDTIME' THEN 4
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
    throw new AppError(
      400,
      'FUTURE_DATE_NOT_ALLOWED',
      `Readings cannot be logged for a future date (today is ${today}).`,
    );
  }
}

function handleDuplicateSlotError(error: unknown, readingDate: string, timeSlot: TimeSlot): never {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
    throw new AppError(
      409,
      'DUPLICATE_SLOT',
      `A ${TIME_SLOT_LABELS[timeSlot]} reading for ${readingDate} already exists.`,
    );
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
    conditions.push(`(COALESCE(notes, '') ILIKE $${idx} OR CAST(value_mg_dl AS TEXT) LIKE $${idx} OR reading_date::TEXT LIKE $${idx})`);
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

  try {
    const result = await pool.query<ReadingRow>(
      `INSERT INTO glucose_readings (user_id, reading_date, time_slot, value_mg_dl, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at`,
      [userId, input.readingDate, input.timeSlot, input.valueMgDl, input.notes],
    );
    return mapReading(result.rows[0]!);
  } catch (error) {
    handleDuplicateSlotError(error, input.readingDate, input.timeSlot);
  }
}

export async function updateReading(
  userId: string,
  readingId: string,
  input: UpdateReadingInput,
): Promise<GlucoseReading> {
  const existing = await getReadingById(userId, readingId);

  const nextDate = input.readingDate ?? existing.readingDate;
  const nextSlot = input.timeSlot ?? existing.timeSlot;
  const nextValue = input.valueMgDl ?? existing.valueMgDl;
  const nextNotes = input.notes !== undefined ? input.notes : existing.notes;

  assertNotFutureDate(nextDate);

  try {
    const result = await pool.query<ReadingRow>(
      `UPDATE glucose_readings
       SET reading_date = $1,
           time_slot = $2,
           value_mg_dl = $3,
           notes = $4
       WHERE id = $5 AND user_id = $6
       RETURNING id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at`,
      [nextDate, nextSlot, nextValue, nextNotes, readingId, userId],
    );
    return mapReading(result.rows[0]!);
  } catch (error) {
    handleDuplicateSlotError(error, nextDate, nextSlot);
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
  // Neutralize CSV formula injection in spreadsheet tools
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
