import { z } from 'zod';
import { GLUCOSE_MAX, GLUCOSE_MIN, TIME_SLOTS } from '../types/domain.js';
import { isValidDateString } from '../utils/date.js';

export const EMPTY_VALUE_MESSAGE = 'Please enter a glucose value.';
export const INVALID_VALUE_MESSAGE = `Value must be between ${GLUCOSE_MIN} and ${GLUCOSE_MAX} mg/dl.`;

function validateGlucoseValue(val: unknown, ctx: z.RefinementCtx): number {
  if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: EMPTY_VALUE_MESSAGE,
    });
    return z.NEVER;
  }

  if (
    typeof val !== 'number' ||
    !Number.isFinite(val) ||
    !Number.isInteger(val) ||
    val < GLUCOSE_MIN ||
    val > GLUCOSE_MAX
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: INVALID_VALUE_MESSAGE,
    });
    return z.NEVER;
  }

  return val;
}

export const requiredGlucoseValueSchema = z.any().superRefine(validateGlucoseValue) as z.ZodType<number>;

export const optionalGlucoseValueSchema = z
  .any()
  .superRefine((val, ctx) => {
    if (val === undefined) return;
    validateGlucoseValue(val, ctx);
  }) as z.ZodType<number | undefined>;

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

export const timeSlotSchema = z.enum(TIME_SLOTS, {
  errorMap: () => ({
    message:
      'Time slot must be MORNING_FASTING, AFTER_BREAKFAST, AFTER_LUNCH, or AFTER_DINNER.',
  }),
});

export const createReadingSchema = z.object({
  readingDate: dateStringSchema,
  timeSlot: timeSlotSchema,
  valueMgDl: requiredGlucoseValueSchema,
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
    timeSlot: timeSlotSchema.optional(),
    valueMgDl: optionalGlucoseValueSchema,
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
  slot: timeSlotSchema.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'highest', 'lowest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

export type CreateReadingInput = z.infer<typeof createReadingSchema>;
export type UpdateReadingInput = z.infer<typeof updateReadingSchema>;
export type ListReadingsQuery = z.infer<typeof listReadingsQuerySchema>;
