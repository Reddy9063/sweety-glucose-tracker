import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { formatReadableDate } from '@/lib/date';
import { SLOT_META } from '@/lib/slots';
import type { GlucoseReading } from '@/types';
import { Button } from './ui/Button';

interface DeleteConfirmDialogProps {
  reading: GlucoseReading | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: (reading: GlucoseReading) => void;
}

export function DeleteConfirmDialog({
  reading,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const open = Boolean(reading);

  return (
    <AlertDialog.Root open={open} onOpenChange={(isOpen) => !isOpen && !deleting && onCancel()}>
      <AnimatePresence>
        {open && reading && (
          <AlertDialog.Portal forceMount>
            <AlertDialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]"
              />
            </AlertDialog.Overlay>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <AlertDialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 6 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-ink shadow-[0_24px_60px_rgba(4,18,20,0.45)] focus:outline-none"
                >
                  <AlertDialog.Title className="text-base font-semibold tracking-[-0.015em] text-ink">
                    Delete this reading?
                  </AlertDialog.Title>
                  <AlertDialog.Description className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    This permanently removes your{' '}
                    <span className="font-medium text-ink">
                      {SLOT_META[reading.timeSlot].label}
                    </span>{' '}
                    entry of{' '}
                    <span className="font-medium text-ink tabular-nums">
                      {reading.valueMgDl} mg/dl
                    </span>{' '}
                    on <span className="font-medium text-ink">{formatReadableDate(reading.readingDate)}</span>.
                  </AlertDialog.Description>
                  <div className="mt-6 flex items-center justify-end gap-2.5">
                    <AlertDialog.Cancel asChild>
                      <Button variant="secondary" disabled={deleting} onClick={onCancel}>
                        Keep reading
                      </Button>
                    </AlertDialog.Cancel>
                    <Button
                      variant="danger"
                      disabled={deleting}
                      onClick={() => onConfirm(reading)}
                    >
                      {deleting ? 'Deleting...' : 'Delete'}
                    </Button>
                  </div>
                </motion.div>
              </AlertDialog.Content>
            </div>
          </AlertDialog.Portal>
        )}
      </AnimatePresence>
    </AlertDialog.Root>
  );
}
