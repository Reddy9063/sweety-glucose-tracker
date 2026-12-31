import { describe, expect, it } from 'vitest';
import {
  enumerateDateRange,
  getMonthToDateRange,
  getPreviousCalendarMonthRange,
  getTodayDateString,
  isFutureDate,
  isValidDateString,
} from '../src/utils/date.js';

describe('date utilities', () => {
  it('validates real Gregorian calendar dates and rejects impossible dates', () => {
    expect(isValidDateString('2026-12-31')).toBe(true);
    expect(isValidDateString('2024-02-29')).toBe(true); // Leap year
    expect(isValidDateString('2025-02-29')).toBe(false); // Non-leap year
    expect(isValidDateString('2026-04-31')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('2026-1-5')).toBe(false);
    expect(isValidDateString('31-12-2026')).toBe(false);
    expect(isValidDateString('not-a-date')).toBe(false);
  });

  it('computes month-to-date range accurately', () => {
    expect(getMonthToDateRange('2026-12-31')).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    expect(getMonthToDateRange('2026-03-01')).toEqual({
      startDate: '2026-03-01',
      endDate: '2026-03-01',
    });
  });

  it('computes previous calendar month across year boundaries and leap years', () => {
    expect(getPreviousCalendarMonthRange('2026-01-15')).toEqual({
      startDate: '2025-12-01',
      endDate: '2025-12-31',
    });
    expect(getPreviousCalendarMonthRange('2024-03-10')).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    expect(getPreviousCalendarMonthRange('2025-03-10')).toEqual({
      startDate: '2025-02-01',
      endDate: '2025-02-28',
    });
    expect(getPreviousCalendarMonthRange('2026-05-20')).toEqual({
      startDate: '2026-04-01',
      endDate: '2026-04-30',
    });
  });

  it('enumerates inclusive calendar ranges accurately', () => {
    expect(enumerateDateRange('2026-01-30', '2026-02-02')).toEqual([
      '2026-01-30',
      '2026-01-31',
      '2026-02-01',
      '2026-02-02',
    ]);
  });

  it('compares future dates deterministically', () => {
    expect(isFutureDate('2027-01-01', '2026-12-31')).toBe(true);
    expect(isFutureDate('2026-12-31', '2026-12-31')).toBe(false);
    expect(isFutureDate('2026-12-30', '2026-12-31')).toBe(false);
  });

  it('formats today string in configured IANA timezone', () => {
    const instant = new Date('2026-12-31T20:00:00.000Z');
    expect(getTodayDateString('UTC', instant)).toBe('2026-12-31');
    expect(getTodayDateString('Asia/Kolkata', instant)).toBe('2027-01-01');
  });
});
