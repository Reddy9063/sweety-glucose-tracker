import { z } from 'zod';
import { dateStringSchema } from './readings.schema.js';

export const dailyReportQuerySchema = z.object({
  date: dateStringSchema.optional(),
});

export const periodReportQuerySchema = z.object({
  asOf: dateStringSchema.optional(),
});

export type DailyReportQuery = z.infer<typeof dailyReportQuerySchema>;
export type PeriodReportQuery = z.infer<typeof periodReportQuerySchema>;
