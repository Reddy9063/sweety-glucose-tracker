export const TIME_SLOTS = [
  'MORNING_FASTING',
  'AFTER_BREAKFAST',
  'AFTER_LUNCH',
  'AFTER_DINNER',
] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  MORNING_FASTING: 'Morning (fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

export const TIME_SLOT_ARTICLES: Record<TimeSlot, 'a' | 'an'> = {
  MORNING_FASTING: 'a',
  AFTER_BREAKFAST: 'an',
  AFTER_LUNCH: 'an',
  AFTER_DINNER: 'an',
};

export function formatDuplicateSlotMessage(slot: TimeSlot): string {
  return `You already have ${TIME_SLOT_ARTICLES[slot]} ${TIME_SLOT_LABELS[slot]} reading for this date.`;
}

export const GLUCOSE_MIN = 40;
export const GLUCOSE_MAX = 600;
export const MAX_READINGS_PER_DAY = 4;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface GlucoseReading {
  id: string;
  readingDate: string;
  timeSlot: TimeSlot;
  valueMgDl: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DailySlotEntry {
  timeSlot: TimeSlot;
  label: string;
  reading: GlucoseReading | null;
}

export interface ReportMetrics {
  average: number | null;
  lowest: number | null;
  highest: number | null;
  count: number;
}

export interface SlotBreakdown {
  timeSlot: TimeSlot;
  label: string;
  average: number | null;
  lowest: number | null;
  highest: number | null;
  count: number;
}

export interface DailyTrendPoint {
  date: string;
  average: number | null;
  lowest: number | null;
  highest: number | null;
  count: number;
}

export interface ReportResponse {
  type: 'daily' | 'month-to-date' | 'previous-month';
  label: string;
  unit: 'mg/dl';
  startDate: string;
  endDate: string;
  metrics: ReportMetrics;
  slotBreakdown: SlotBreakdown[];
  trend: DailyTrendPoint[];
  readings?: GlucoseReading[];
}
