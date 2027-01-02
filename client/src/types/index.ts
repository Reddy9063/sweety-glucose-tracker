export const TIME_SLOTS = [
  'MORNING_FASTING',
  'AFTER_BREAKFAST',
  'AFTER_LUNCH',
  'AFTER_DINNER',
] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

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

export interface DailyReadingsResponse {
  date: string;
  slots: DailySlotEntry[];
  completedCount: number;
}

export interface PaginatedReadingsResponse {
  readings: GlucoseReading[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ReportMetrics {
  average: number | null;
  lowest: number | null;
  highest: number | null;
  count: number;
}

export interface SlotBreakdown extends ReportMetrics {
  timeSlot: TimeSlot;
  label: string;
}

export interface DailyTrendPoint extends ReportMetrics {
  date: string;
}

export type ReportType = 'daily' | 'month-to-date' | 'previous-month';

export interface ReportResponse {
  type: ReportType;
  label: string;
  unit: 'mg/dl';
  startDate: string;
  endDate: string;
  metrics: ReportMetrics;
  slotBreakdown: SlotBreakdown[];
  trend: DailyTrendPoint[];
  readings?: GlucoseReading[];
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string>;
  };
}
