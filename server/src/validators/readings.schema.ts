import { z } from 'zod';
import { TIME_SLOTS } from '../types/domain.js';
import { isValidDateString } from '../utils/date.js';

export const dateStringSchema = z
  .string({ required_error: 'Date is required.' })
  .trim()
  .refine(isValidDateString, 'Date must be a valid calendar date in YYYY-MM-DD format.');

export const uuidParamSchema = z.object({
  id: z.string().uuid('Reading ID must be a valid UUID.'),
});

export const dateParamSchema = z.object({
  date: dateStringSchema,
});

export const createReadingSchema = z.object({
  readingDate: dateStringSchema,
  timeSlot: z.enum(TIME_SLOTS, {
    errorMap: () => ({
      message: 'Time slot must be FASTING, BEFORE_LUNCH, BEFORE_DINNER, or BEDTIME.',
    }),
  }),
  valueMgDl: z
    .number({
      required_error: 'Glucose value is required.',
      invalid_type_error: 'Glucose value must be a number.',
    })
    .int('Glucose value must be a whole number (mg/dL).')
    .min(20, 'Glucose value must be at least 20 mg/dL.')
    .max(600, 'Glucose value must be 600 mg/dL or less.'),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be 500 characters or fewer.')
    .nullable()
    .optional()
    .transform((val) => (val === undefined || val === '' ? null : val)),
});

export const updateReadingSchema = z
  .object({
    readingDate: dateStringSchema.optional(),
    timeSlot: z
      .enum(TIME_SLOTS, {
        errorMap: () => ({
          message: 'Time slot must be FASTING, BEFORE_LUNCH, BEFORE_DINNER, or BEDTIME.',
        }),
      })
      .optional(),
    valueMgDl: z
      .number({ invalid_type_error: 'Glucose value must be a number.' })
      .int('Glucose value must be a whole number (mg/dL).')
      .min(20, 'Glucose value must be at least 20 mg/dL.')
      .max(600, 'Glucose value must be 600 mg/dL or less.')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes must be 500 characters or fewer.')
      .nullable()
      .optional()
      .transform((val) => (val === '' ? null : val)),
  })
  .refine(
    (data) =>
      data.readingDate !== undefined ||
      data.timeSlot !== undefined ||
      data.valueMgDl !== undefined ||
      data.notes !== undefined,
    { message: 'Provide at least one field to update.' },
  );

export const listReadingsQuerySchema = z.object({
  date: dateStringSchema.optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
  slot: z.enum(TIME_SLOTS).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'highest', 'lowest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

export type CreateReadingInput = z.infer<typeof createReadingSchema>;
export type UpdateReadingInput = z.infer<typeof updateReadingSchema>;
export type ListReadingsQuery = z.infer<typeof listReadingsQuerySchema>;
