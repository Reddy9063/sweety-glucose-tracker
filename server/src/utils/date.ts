const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateRange {
  startDate: string;
  endDate: string;
}

/**
 * Validates strict YYYY-MM-DD calendar date strings (rejects 2025-02-29, 2026-04-31, etc.).
 */
export function isValidDateString(value: string): boolean {
  const match = DATE_REGEX.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Returns the current calendar date (YYYY-MM-DD) in the configured IANA timezone.
 */
export function getTodayDateString(timeZone: string = 'UTC', now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Compares two validated YYYY-MM-DD strings lexicographically (safe because ISO-8601).
 */
export function isFutureDate(dateStr: string, todayStr: string): boolean {
  return dateStr > todayStr;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function getMonthToDateRange(asOfDate: string): DateRange {
  const match = DATE_REGEX.exec(asOfDate);
  if (!match) {
    throw new Error(`Invalid date string: ${asOfDate}`);
  }
  const year = match[1];
  const month = match[2];
  return {
    startDate: `${year}-${month}-01`,
    endDate: asOfDate,
  };
}

export function getPreviousCalendarMonthRange(asOfDate: string): DateRange {
  const match = DATE_REGEX.exec(asOfDate);
  if (!match) {
    throw new Error(`Invalid date string: ${asOfDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const lastDay = getDaysInMonth(prevYear, prevMonth);

  return {
    startDate: `${prevYear}-${pad2(prevMonth)}-01`,
    endDate: `${prevYear}-${pad2(prevMonth)}-${pad2(lastDay)}`,
  };
}

export function enumerateDateRange(startDate: string, endDate: string): string[] {
  const startMatch = DATE_REGEX.exec(startDate);
  const endMatch = DATE_REGEX.exec(endDate);
  if (!startMatch || !endMatch) {
    throw new Error('Invalid date range');
  }

  const dates: string[] = [];
  const cursor = new Date(
    Date.UTC(Number(startMatch[1]), Number(startMatch[2]) - 1, Number(startMatch[3])),
  );
  const end = new Date(
    Date.UTC(Number(endMatch[1]), Number(endMatch[2]) - 1, Number(endMatch[3])),
  );

  while (cursor <= end) {
    const y = cursor.getUTCFullYear();
    const m = pad2(cursor.getUTCMonth() + 1);
    const d = pad2(cursor.getUTCDate());
    dates.push(`${y}-${m}-${d}`);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function subtractDays(dateStr: string, days: number): string {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  d.setUTCDate(d.getUTCDate() - days);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
