import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  type DailyTrendPoint,
  type ReportMetrics,
  type ReportResponse,
  type SlotBreakdown,
  type TimeSlot,
} from '../types/domain.js';
import {
  enumerateDateRange,
  getMonthToDateRange,
  getPreviousCalendarMonthRange,
  getTodayDateString,
  isFutureDate,
} from '../utils/date.js';
import { mapReading } from './readings.service.js';

interface AggregateRow {
  average: string | null;
  lowest: number | null;
  highest: number | null;
  count: string;
}

interface SlotAggregateRow extends AggregateRow {
  time_slot: TimeSlot;
}

interface DayAggregateRow extends AggregateRow {
  reading_date: string;
}

interface ReadingRow {
  id: string;
  reading_date: string;
  time_slot: TimeSlot;
  value_mg_dl: number;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

function toMetrics(row: AggregateRow | undefined): ReportMetrics {
  const count = Number(row?.count ?? 0);
  if (count === 0) {
    return { average: null, lowest: null, highest: null, count: 0 };
  }
  return {
    average: row?.average !== null && row?.average !== undefined ? Number(Number(row.average).toFixed(1)) : null,
    lowest: row?.lowest ?? null,
    highest: row?.highest ?? null,
    count,
  };
}

function resolveReferenceDate(requested?: string): string {
  const today = getTodayDateString(env.APP_TIMEZONE);
  const effective = requested ?? today;
  if (isFutureDate(effective, today)) {
    throw new AppError(
      400,
      'FUTURE_DATE_NOT_ALLOWED',
      `Report date cannot be in the future (today is ${today}).`,
    );
  }
  return effective;
}

async function buildRangeReport(
  userId: string,
  type: ReportResponse['type'],
  label: string,
  startDate: string,
  endDate: string,
  includeReadings: boolean,
): Promise<ReportResponse> {
  const [summaryResult, slotResult, dailyResult, readingsResult] = await Promise.all([
    pool.query<AggregateRow>(
      `SELECT
         AVG(value_mg_dl)::NUMERIC(10, 2)::TEXT AS average,
         MIN(value_mg_dl) AS lowest,
         MAX(value_mg_dl) AS highest,
         COUNT(*)::TEXT AS count
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
      [userId, startDate, endDate],
    ),
    pool.query<SlotAggregateRow>(
      `SELECT
         time_slot,
         AVG(value_mg_dl)::NUMERIC(10, 2)::TEXT AS average,
         MIN(value_mg_dl) AS lowest,
         MAX(value_mg_dl) AS highest,
         COUNT(*)::TEXT AS count
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
       GROUP BY time_slot`,
      [userId, startDate, endDate],
    ),
    pool.query<DayAggregateRow>(
      `SELECT
         reading_date,
         AVG(value_mg_dl)::NUMERIC(10, 2)::TEXT AS average,
         MIN(value_mg_dl) AS lowest,
         MAX(value_mg_dl) AS highest,
         COUNT(*)::TEXT AS count
       FROM glucose_readings
       WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
       GROUP BY reading_date
       ORDER BY reading_date ASC`,
      [userId, startDate, endDate],
    ),
    includeReadings
      ? pool.query<ReadingRow>(
          `SELECT id, reading_date, time_slot, value_mg_dl, notes, created_at, updated_at
           FROM glucose_readings
           WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
           ORDER BY reading_date ASC,
             CASE time_slot
               WHEN 'FASTING' THEN 1
               WHEN 'BEFORE_LUNCH' THEN 2
               WHEN 'BEFORE_DINNER' THEN 3
               WHEN 'BEDTIME' THEN 4
             END ASC`,
          [userId, startDate, endDate],
        )
      : Promise.resolve(null),
  ]);

  const slotMap = new Map<TimeSlot, SlotAggregateRow>();
  for (const row of slotResult.rows) {
    slotMap.set(row.time_slot, row);
  }

  const slotBreakdown: SlotBreakdown[] = TIME_SLOTS.map((slot) => {
    const metrics = toMetrics(slotMap.get(slot));
    return {
      timeSlot: slot,
      label: TIME_SLOT_LABELS[slot],
      ...metrics,
    };
  });

  const dayMap = new Map<string, DayAggregateRow>();
  for (const row of dailyResult.rows) {
    dayMap.set(row.reading_date, row);
  }

  const trend: DailyTrendPoint[] = enumerateDateRange(startDate, endDate).map((date) => {
    const metrics = toMetrics(dayMap.get(date));
    return {
      date,
      ...metrics,
    };
  });

  return {
    type,
    label,
    unit: 'mg/dL',
    startDate,
    endDate,
    metrics: toMetrics(summaryResult.rows[0]),
    slotBreakdown,
    trend,
    ...(readingsResult ? { readings: readingsResult.rows.map(mapReading) } : {}),
  };
}

export async function getDailyReport(userId: string, requestedDate?: string): Promise<ReportResponse> {
  const date = resolveReferenceDate(requestedDate);
  return buildRangeReport(userId, 'daily', `Daily Report (${date})`, date, date, true);
}

export async function getMonthToDateReport(
  userId: string,
  requestedAsOf?: string,
): Promise<ReportResponse> {
  const asOf = resolveReferenceDate(requestedAsOf);
  const { startDate, endDate } = getMonthToDateRange(asOf);
  return buildRangeReport(
    userId,
    'month-to-date',
    `Month-to-Date (${startDate} to ${endDate})`,
    startDate,
    endDate,
    false,
  );
}

export async function getPreviousMonthReport(
  userId: string,
  requestedAsOf?: string,
): Promise<ReportResponse> {
  const asOf = resolveReferenceDate(requestedAsOf);
  const { startDate, endDate } = getPreviousCalendarMonthRange(asOf);
  const monthLabel = startDate.slice(0, 7);
  return buildRangeReport(
    userId,
    'previous-month',
    `Previous Month (${monthLabel})`,
    startDate,
    endDate,
    false,
  );
}
