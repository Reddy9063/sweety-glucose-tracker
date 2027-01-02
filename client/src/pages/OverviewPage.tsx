import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeleteConfirmDialog } from '@/components/DeleteConfirmDialog';
import { MetricCard } from '@/components/MetricCard';
import { ReadingDialog } from '@/components/ReadingDialog';
import { SlotGridSkeleton } from '@/components/Skeletons';
import { SlotCard } from '@/components/SlotCard';
import { StaticProgressFallback } from '@/components/three/StaticProgressFallback';
import { useToast } from '@/components/Toast';

const ProgressOrbScene = lazy(() => import('@/components/three/ProgressOrbScene'));
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError } from '@/lib/api';
import {
  addDaysToDateString,
  formatReadableDate,
  formatRelativeDateLabel,
  getLocalTodayString,
} from '@/lib/date';
import type { DailyReadingsResponse, GlucoseReading, TimeSlot } from '@/types';

export function OverviewPage() {
  const { user } = useAuth();
  const toast = useToast();
  const today = getLocalTodayString();

  const [selectedDate, setSelectedDate] = useState(today);
  const [data, setData] = useState<DailyReadingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReading, setEditingReading] = useState<GlucoseReading | null>(null);
  const [defaultSlot, setDefaultSlot] = useState<TimeSlot>('MORNING_FASTING');

  const [deletingTarget, setDeletingTarget] = useState<GlucoseReading | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savePulseKey, setSavePulseKey] = useState(0);

  const loadDate = useCallback(async (date: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.readings.byDate(date);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load daily readings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDate(selectedDate);
  }, [selectedDate, loadDate]);

  const recordedValues = (data?.slots ?? [])
    .map((s) => s.reading?.valueMgDl)
    .filter((v): v is number => typeof v === 'number');

  const dayAverage =
    recordedValues.length > 0
      ? (recordedValues.reduce((sum, v) => sum + v, 0) / recordedValues.length).toFixed(1)
      : '—';
  const dayLowest = recordedValues.length > 0 ? String(Math.min(...recordedValues)) : '—';
  const dayHighest = recordedValues.length > 0 ? String(Math.max(...recordedValues)) : '—';
  const completedCount = data?.completedCount ?? 0;
  const firstEmptySlot =
    data?.slots.find((s) => s.reading === null)?.timeSlot ?? 'MORNING_FASTING';

  function openAddDialog(slot?: TimeSlot) {
    setEditingReading(null);
    setDefaultSlot(slot ?? firstEmptySlot);
    setDialogOpen(true);
  }

  function openEditDialog(reading: GlucoseReading) {
    setEditingReading(reading);
    setDialogOpen(true);
  }

  async function handleSaveReading(payload: {
    readingDate: string;
    timeSlot: TimeSlot;
    valueMgDl: number;
    notes: string | null;
  }) {
    if (editingReading) {
      await api.readings.update(editingReading.id, payload);
      toast.success('Reading updated', `${payload.valueMgDl} mg/dl saved.`);
    } else {
      await api.readings.create(payload);
      toast.success('Reading logged', `${payload.valueMgDl} mg/dl recorded.`);
    }
    if (payload.readingDate !== selectedDate) {
      setSelectedDate(payload.readingDate);
    } else {
      await loadDate(selectedDate);
    }
    setSavePulseKey((k) => k + 1);
  }

  async function handleConfirmDelete(reading: GlucoseReading) {
    setDeleting(true);
    try {
      await api.readings.delete(reading.id);
      toast.success('Reading deleted');
      setDeletingTarget(null);
      await loadDate(selectedDate);
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Please try again.',
      );
    } finally {
      setDeleting(false);
    }
  }

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="space-y-7"
    >
      {/* Page header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-ink-tertiary">
            Overview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-[28px]">
            Hello, {firstName}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track your four daily glucose slots for{' '}
            <span className="font-medium text-ink">{formatReadableDate(selectedDate)}</span>.
          </p>
        </div>

        <Button
          onClick={() => openAddDialog()}
          size="md"
          disabled={selectedDate > today}
          className="w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Log reading
        </Button>
      </header>

      {/* Date switcher bar + slot completion progress */}
      <section
        aria-label="Selected date controls"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
      >
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <Button
            variant="secondary"
            size="iconSm"
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-2.5">
            <label htmlFor="overview-date" className="sr-only">
              Select date
            </label>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-tertiary" />
              <input
                id="overview-date"
                type="date"
                max={today}
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="h-9 rounded-lg border border-border bg-canvas/70 pl-8 pr-2.5 text-xs font-medium text-ink tabular-nums focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage/15"
              />
            </div>
            <span className="hidden text-xs font-medium text-ink-secondary md:inline">
              {formatRelativeDateLabel(selectedDate)}
            </span>
          </div>

          <Button
            variant="secondary"
            size="iconSm"
            disabled={selectedDate >= today}
            onClick={() => setSelectedDate((d) => addDaysToDateString(d, 1))}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>

          {selectedDate !== today && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedDate(today)}
              className="text-sage hover:text-sage-hover"
            >
              Today
            </Button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="h-[68px] w-[68px] shrink-0">
            <Suspense
              fallback={
                <StaticProgressFallback
                  completedSlots={(data?.slots ?? []).map((s) => Boolean(s.reading))}
                  className="h-[68px] w-[68px]"
                />
              }
            >
              <ProgressOrbScene
                completedSlots={
                  data?.slots
                    ? data.slots.map((s) => Boolean(s.reading))
                    : [false, false, false, false]
                }
                pulseKey={savePulseKey}
                className="h-[68px] w-[68px]"
              />
            </Suspense>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink-secondary tabular-nums whitespace-nowrap">
              {completedCount} of 4 slots logged
            </span>
            <div
              className="h-2 w-28 overflow-hidden rounded-full bg-surface-muted"
              role="progressbar"
              aria-valuenow={completedCount}
              aria-valuemin={0}
              aria-valuemax={4}
              aria-label="Daily slots logged"
            >
              <motion.div
                className="h-full rounded-full bg-sage"
                initial={false}
                animate={{ width: `${(completedCount / 4) * 100}%` }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Four daily time slots */}
      <section aria-labelledby="slots-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="slots-heading" className="text-sm font-semibold text-ink">
            Daily time slots
          </h2>
          <span className="text-xs text-ink-tertiary">Units in mg/dl</span>
        </div>

        {error ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft px-5 py-4 text-sm text-danger">
            {error}
          </div>
        ) : loading ? (
          <SlotGridSkeleton />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {data?.slots.map((entry, idx) => (
              <SlotCard
                key={entry.timeSlot}
                entry={entry}
                index={idx}
                isFutureBlocked={selectedDate > today}
                onAdd={(slot) => openAddDialog(slot)}
                onEdit={openEditDialog}
                onDelete={(reading) => setDeletingTarget(reading)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Compact summary row */}
      <section aria-labelledby="day-summary-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="day-summary-heading" className="text-sm font-semibold text-ink">
            Selected day summary
          </h2>
          <Link
            to="/reports"
            className="inline-flex items-center gap-1 text-xs font-medium text-sage hover:underline"
          >
            View full reports
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <MetricCard
            label="Day average"
            value={dayAverage}
            unit={recordedValues.length > 0 ? 'mg/dl' : undefined}
            caption={
              recordedValues.length > 0
                ? `Across ${recordedValues.length} ${recordedValues.length === 1 ? 'reading' : 'readings'}`
                : 'No entries logged yet'
            }
            icon={Activity}
            index={0}
          />
          <MetricCard
            label="Lowest"
            value={dayLowest}
            unit={recordedValues.length > 0 ? 'mg/dl' : undefined}
            caption="Minimum recorded value"
            icon={TrendingDown}
            index={1}
          />
          <MetricCard
            label="Highest"
            value={dayHighest}
            unit={recordedValues.length > 0 ? 'mg/dl' : undefined}
            caption="Maximum recorded value"
            icon={TrendingUp}
            index={2}
          />
        </div>
      </section>

      <ReadingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingReading={editingReading}
        defaultDate={selectedDate}
        defaultSlot={defaultSlot}
        onSubmit={handleSaveReading}
      />

      <DeleteConfirmDialog
        reading={deletingTarget}
        deleting={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </motion.div>
  );
}
