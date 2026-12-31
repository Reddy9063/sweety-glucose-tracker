export const TIME_SLOTS = ['FASTING', 'BEFORE_LUNCH', 'BEFORE_DINNER', 'BEDTIME'] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  FASTING: 'Fasting',
  BEFORE_LUNCH: 'Before Lunch',
  BEFORE_DINNER: 'Before Dinner',
  BEDTIME: 'Bedtime',
};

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
  unit: 'mg/dL';
  startDate: string;
  endDate: string;
  metrics: ReportMetrics;
  slotBreakdown: SlotBreakdown[];
  trend: DailyTrendPoint[];
  readings?: GlucoseReading[];
}
