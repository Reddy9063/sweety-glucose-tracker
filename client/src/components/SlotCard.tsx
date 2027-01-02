import { motion } from 'framer-motion';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { SLOT_META } from '@/lib/slots';
import type { DailySlotEntry, GlucoseReading, TimeSlot } from '@/types';
import { Button } from './ui/Button';

interface SlotCardProps {
  entry: DailySlotEntry;
  index: number;
  isFutureBlocked?: boolean;
  onAdd: (slot: TimeSlot) => void;
  onEdit: (reading: GlucoseReading) => void;
  onDelete: (reading: GlucoseReading) => void;
}

export function SlotCard({ entry, index, isFutureBlocked, onAdd, onEdit, onDelete }: SlotCardProps) {
  const meta = SLOT_META[entry.timeSlot];
  const Icon = meta.icon;
  const reading = entry.reading;

  if (reading) {
    return (
      <motion.article
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: index * 0.045, ease: 'easeOut' }}
        className="group relative flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(30,36,33,0.03)] transition-colors hover:border-sage-border"
      >
        <div
          aria-hidden="true"
          className="absolute left-0 top-5 bottom-5 w-[3px] rounded-r-full bg-sage"
        />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sage-soft text-sage">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">{meta.label}</h3>
              <p className="text-xs text-ink-tertiary">{meta.hint}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-2.5 py-0.5 text-[11px] font-medium text-sage">
            <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden="true" />
            Recorded
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[34px] font-semibold leading-none tracking-[-0.035em] text-ink tabular-nums">
                {reading.valueMgDl}
              </span>
              <span className="text-xs font-medium text-ink-secondary">mg/dl</span>
            </div>
            <p className="mt-2 min-h-[1.25rem] text-xs leading-relaxed text-ink-secondary line-clamp-2">
              {reading.notes ? reading.notes : 'No note added'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => onEdit(reading)}
              aria-label={`Edit ${meta.label} reading`}
              title="Edit reading"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => onDelete(reading)}
              aria-label={`Delete ${meta.label} reading`}
              title="Delete reading"
              className="hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: index * 0.045, ease: 'easeOut' }}
      className="flex flex-col justify-between rounded-2xl border border-dashed border-border-strong bg-canvas/70 p-5 transition-colors hover:bg-surface/80 hover:border-sage-border"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted text-ink-tertiary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-medium text-ink-secondary">{meta.label}</h3>
            <p className="text-xs text-ink-tertiary">{meta.hint}</p>
          </div>
        </div>
        <span className="inline-flex items-center rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-ink-tertiary">
          Empty
        </span>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-medium leading-none tracking-[-0.02em] text-border-strong tabular-nums">
            — —
          </p>
          <p className="mt-2.5 text-xs text-ink-tertiary">Not yet recorded for this date</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={isFutureBlocked}
          onClick={() => onAdd(entry.timeSlot)}
          aria-label={`Log ${meta.label} reading`}
        >
          <Plus className="h-3.5 w-3.5" />
          Log
        </Button>
      </div>
    </motion.article>
  );
}
