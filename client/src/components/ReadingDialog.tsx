import * as Dialog from '@radix-ui/react-dialog';
import * as Label from '@radix-ui/react-label';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { getLocalTodayString } from '@/lib/date';
import { ORDERED_SLOTS } from '@/lib/slots';
import type { GlucoseReading, TimeSlot } from '@/types';
import { Button } from './ui/Button';
import { Input, Textarea } from './ui/Input';
import { Select } from './ui/Select';

interface ReadingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingReading?: GlucoseReading | null;
  defaultDate?: string;
  defaultSlot?: TimeSlot;
  onSubmit: (payload: {
    readingDate: string;
    timeSlot: TimeSlot;
    valueMgDl: number;
    notes: string | null;
  }) => Promise<void>;
}

interface FieldErrors {
  readingDate?: string;
  timeSlot?: string;
  valueMgDl?: string;
  notes?: string;
  form?: string;
}

export function ReadingDialog({
  open,
  onOpenChange,
  editingReading,
  defaultDate,
  defaultSlot,
  onSubmit,
}: ReadingDialogProps) {
  const today = getLocalTodayString();
  const isEditing = Boolean(editingReading);

  const [readingDate, setReadingDate] = useState(defaultDate ?? today);
  const [timeSlot, setTimeSlot] = useState<TimeSlot>(defaultSlot ?? 'MORNING_FASTING');
  const [valueInput, setValueInput] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (editingReading) {
        setReadingDate(editingReading.readingDate);
        setTimeSlot(editingReading.timeSlot);
        setValueInput(String(editingReading.valueMgDl));
        setNotes(editingReading.notes ?? '');
      } else {
        setReadingDate(defaultDate ?? today);
        setTimeSlot(defaultSlot ?? 'MORNING_FASTING');
        setValueInput('');
        setNotes('');
      }
      setErrors({});
      setSubmitting(false);
    }
  }, [open, editingReading, defaultDate, defaultSlot, today]);

  function validateClient(): number | null {
    const nextErrors: FieldErrors = {};

    if (!readingDate || !/^\d{4}-\d{2}-\d{2}$/.test(readingDate)) {
      nextErrors.readingDate = 'Please select a valid calendar date.';
    } else if (readingDate > today) {
      nextErrors.readingDate = 'Date cannot be in the future.';
    }

    const trimmedValue = valueInput.trim();
    if (!trimmedValue) {
      nextErrors.valueMgDl = 'Please enter a glucose value.';
    } else if (!/^-?\d+$/.test(trimmedValue)) {
      nextErrors.valueMgDl = 'Value must be between 40 and 600 mg/dl.';
    } else {
      const numericValue = Number(trimmedValue);
      if (!Number.isSafeInteger(numericValue) || numericValue < 40 || numericValue > 600) {
        nextErrors.valueMgDl = 'Value must be between 40 and 600 mg/dl.';
      }
    }

    if (notes.trim().length > 500) {
      nextErrors.notes = 'Notes must be 500 characters or fewer.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0 ? Number(trimmedValue) : null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsedValue = validateClient();
    if (parsedValue === null) return;

    setSubmitting(true);
    setErrors({});
    try {
      await onSubmit({
        readingDate,
        timeSlot,
        valueMgDl: parsedValue,
        notes: notes.trim() ? notes.trim() : null,
      });
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'DUPLICATE_SLOT' || err.code === 'MAX_DAILY_READINGS') {
          setErrors({ form: err.message });
        } else if (err.code === 'FUTURE_DATE_NOT_ALLOWED') {
          setErrors({ readingDate: err.message, form: err.message });
        } else if (err.details) {
          setErrors({
            readingDate: err.details.readingDate,
            timeSlot: err.details.timeSlot,
            valueMgDl: err.details.valueMgDl,
            notes: err.details.notes,
            form: err.message,
          });
        } else {
          setErrors({ form: err.message });
        }
      } else {
        setErrors({ form: 'Could not save this reading. Please try again.' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]"
              />
            </Dialog.Overlay>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <Dialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 6 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-[0_24px_60px_rgba(4,18,20,0.45)] focus:outline-none"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Dialog.Title className="text-lg font-semibold tracking-[-0.02em] text-ink">
                        {isEditing ? 'Edit reading' : 'Log glucose reading'}
                      </Dialog.Title>
                      <Dialog.Description className="mt-1 text-xs text-ink-secondary">
                        Record one value per daily time slot (whole number, 40–600 mg/dl).
                      </Dialog.Description>
                    </div>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close dialog"
                        className="rounded-lg p-1.5 text-ink-tertiary hover:bg-surface-muted hover:text-ink"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                    {errors.form && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errors.form}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label.Root
                          htmlFor="reading-date"
                          className="block text-xs font-medium text-ink"
                        >
                          Date
                        </Label.Root>
                        <Input
                          id="reading-date"
                          type="date"
                          max={today}
                          value={readingDate}
                          onChange={(e) => setReadingDate(e.target.value)}
                          aria-invalid={Boolean(errors.readingDate)}
                        />
                        {errors.readingDate && (
                          <p className="text-xs text-danger">{errors.readingDate}</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label.Root
                          htmlFor="reading-slot"
                          className="block text-xs font-medium text-ink"
                        >
                          Time slot
                        </Label.Root>
                        <Select
                          id="reading-slot"
                          value={timeSlot}
                          onValueChange={(value) => setTimeSlot(value as TimeSlot)}
                          options={ORDERED_SLOTS.map((slot) => ({
                            value: slot.value,
                            label: slot.label,
                          }))}
                        />
                        {errors.timeSlot && (
                          <p className="text-xs text-danger">{errors.timeSlot}</p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label.Root
                        htmlFor="reading-value"
                        className="block text-xs font-medium text-ink"
                      >
                        Glucose reading (mg/dl)
                      </Label.Root>
                      <div className="relative">
                        <Input
                          id="reading-value"
                          type="text"
                          inputMode="numeric"
                          placeholder="Whole number (40–600)"
                          value={valueInput}
                          onChange={(e) => setValueInput(e.target.value)}
                          aria-invalid={Boolean(errors.valueMgDl)}
                          aria-describedby="reading-value-hint"
                          className="pr-16 tabular-nums font-medium"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-ink-tertiary">
                          mg/dl
                        </span>
                      </div>
                      {errors.valueMgDl ? (
                        <p className="text-xs text-danger">{errors.valueMgDl}</p>
                      ) : (
                        <p id="reading-value-hint" className="text-[11px] text-ink-tertiary">
                          Whole number between 40 and 600 mg/dl.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label.Root
                          htmlFor="reading-notes"
                          className="block text-xs font-medium text-ink"
                        >
                          Notes <span className="font-normal text-ink-tertiary">(optional)</span>
                        </Label.Root>
                        <span className="text-[11px] text-ink-tertiary tabular-nums">
                          {notes.length}/500
                        </span>
                      </div>
                      <Textarea
                        id="reading-notes"
                        rows={3}
                        maxLength={500}
                        placeholder="Context like meal timing, exercise, or sleep..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        aria-invalid={Boolean(errors.notes)}
                      />
                      {errors.notes && <p className="text-xs text-danger">{errors.notes}</p>}
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <Dialog.Close asChild>
                        <Button variant="secondary" disabled={submitting}>
                          Cancel
                        </Button>
                      </Dialog.Close>
                      <Button type="submit" disabled={submitting}>
                        {submitting
                          ? 'Saving...'
                          : isEditing
                            ? 'Save changes'
                            : 'Save reading'}
                      </Button>
                    </div>
                  </form>
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
