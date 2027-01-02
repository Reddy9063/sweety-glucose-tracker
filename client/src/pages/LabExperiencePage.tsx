import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DeleteConfirmDialog } from '@/components/DeleteConfirmDialog';
import { LabFallback } from '@/components/lab/LabFallback';
import type { SavePulseEvent } from '@/components/lab/LabScene3D';
import { LabShell } from '@/components/lab/LabShell';
import { ReadingDialog } from '@/components/ReadingDialog';
import { useToast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import {
  addDaysToDateString,
  formatReadableDate,
  formatShortDate,
  getLocalTodayString,
} from '@/lib/date';
import { SLOT_META } from '@/lib/slots';
import { cn } from '@/lib/utils';
import type {
  DailyReadingsResponse,
  GlucoseReading,
  ReportResponse,
  ReportType,
  TimeSlot,
} from '@/types';

const LabScene3D = lazy(() => import('@/components/lab/LabScene3D'));

const CHAPTERS = [
  { id: 'lab', label: 'Lab' },
  { id: 'moments', label: 'Moments' },
  { id: 'story', label: 'Story' },
  { id: 'observatory', label: 'Reports' },
];

const REPORT_TABS: Array<{ value: ReportType; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'month-to-date', label: 'Month-to-Date' },
  { value: 'previous-month', label: 'Monthly (Previous)' },
];

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      date?: string;
      label?: string;
      average?: number | null;
      lowest?: number | null;
      highest?: number | null;
      count?: number;
      value?: number | null;
    };
  }>;
}

function LabChartTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const pt = payload[0]!.payload;
  const val = pt.average ?? pt.value;
  if (val === null || val === undefined) return null;
  return (
    <div className="rounded-xl border border-lab-border-strong bg-lab-deep/95 px-3.5 py-2.5 text-xs text-ivory shadow-xl backdrop-blur-md">
      <p className="font-semibold text-ivory">{pt.label ?? (pt.date ? formatShortDate(pt.date) : '')}</p>
      <p className="mt-1 tabular-nums text-jade font-semibold">
        {typeof val === 'number' ? val.toFixed(pt.average !== undefined ? 1 : 0) : val} mg/dl
      </p>
      {pt.lowest !== undefined && pt.highest !== undefined && pt.lowest !== null && (
        <p className="mt-0.5 tabular-nums text-ivory-subtle">
          {pt.lowest}–{pt.highest} mg/dl · {pt.count} {pt.count === 1 ? 'entry' : 'entries'}
        </p>
      )}
    </div>
  );
}

export function LabExperiencePage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const today = getLocalTodayString();

  // Single native scroll progress ref read smoothly by the persistent 3D camera rig
  const scrollProgressRef = useRef(0);
  const [activeChapter, setActiveChapter] = useState('lab');

  const [selectedDate, setSelectedDate] = useState(today);
  const [dailyData, setDailyData] = useState<DailyReadingsResponse | null>(null);
  const [recentReadings, setRecentReadings] = useState<GlucoseReading[]>([]);
  const [reportTab, setReportTab] = useState<ReportType>('month-to-date');
  const [reportDate, setReportDate] = useState(today);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [storyReport, setStoryReport] = useState<ReportResponse | null>(null);

  const [loadingDaily, setLoadingDaily] = useState(true);
  const [loadingReport, setLoadingReport] = useState(true);
  const [pulseEvent, setPulseEvent] = useState<SavePulseEvent | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReading, setEditingReading] = useState<GlucoseReading | null>(null);
  const [defaultSlot, setDefaultSlot] = useState<TimeSlot>('MORNING_FASTING');
  const [deletingTarget, setDeletingTarget] = useState<GlucoseReading | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(
    async (date: string, rTab: ReportType, rDate: string) => {
      setLoadingDaily(true);
      setLoadingReport(true);
      try {
        const [dRes, listRes, mtdStory, rRes] = await Promise.all([
          api.readings.byDate(date),
          api.readings.list({ limit: 8, sort: 'newest' }),
          api.reports.monthToDate(today),
          rTab === 'daily'
            ? api.reports.daily(rDate)
            : rTab === 'month-to-date'
              ? api.reports.monthToDate(rDate)
              : api.reports.previousMonth(rDate),
        ]);
        setDailyData(dRes);
        setRecentReadings(listRes.readings);
        setStoryReport(mtdStory.report);
        setReport(rRes.report);
      } catch (err) {
        toast.error(
          'Unable to load readings',
          err instanceof ApiError ? err.message : 'Please try again.',
        );
      } finally {
        setLoadingDaily(false);
        setLoadingReport(false);
      }
    },
    [today, toast],
  );

  useEffect(() => {
    void loadAll(selectedDate, reportTab, reportDate);
  }, [selectedDate, reportTab, reportDate, loadAll]);

  // Honor ?action=log from header rail on other routes
  useEffect(() => {
    if (searchParams.get('action') === 'log') {
      setEditingReading(null);
      setDialogOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Single passive native scroll listener driving both 3D camera progress & active chapter indicator
  useEffect(() => {
    const updateScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      scrollProgressRef.current = progress;
      if (progress < 0.22) setActiveChapter('lab');
      else if (progress < 0.5) setActiveChapter('moments');
      else if (progress < 0.78) setActiveChapter('story');
      else setActiveChapter('observatory');
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  const latestReading = recentReadings[0] ?? null;
  const hasAnyData = recentReadings.length > 0;
  const completedCount = dailyData?.completedCount ?? 0;

  const openAddDialog = useCallback(
    (slot?: TimeSlot) => {
      const fallbackSlot =
        dailyData?.slots.find((s) => s.reading === null)?.timeSlot ?? 'MORNING_FASTING';
      setEditingReading(null);
      setDefaultSlot(slot ?? fallbackSlot);
      setDialogOpen(true);
    },
    [dailyData],
  );

  const openEditDialog = useCallback((reading: GlucoseReading) => {
    setEditingReading(reading);
    setDialogOpen(true);
  }, []);

  const handleMarkerClick = useCallback(
    (slot: TimeSlot) => {
      const entry = dailyData?.slots.find((s) => s.timeSlot === slot);
      if (entry?.reading) {
        openEditDialog(entry.reading);
      } else {
        openAddDialog(slot);
      }
    },
    [dailyData, openAddDialog, openEditDialog],
  );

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
    setPulseEvent({ slot: payload.timeSlot, key: Date.now() });
    const targetDate = payload.readingDate;
    setSelectedDate(targetDate);
    await loadAll(targetDate, reportTab, reportDate);
  }

  async function handleConfirmDelete(reading: GlucoseReading) {
    setDeleting(true);
    try {
      await api.readings.delete(reading.id);
      toast.success('Reading deleted');
      setDeletingTarget(null);
      await loadAll(selectedDate, reportTab, reportDate);
    } catch (err) {
      toast.error('Delete failed', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  function jumpToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  const storyChartData = useMemo(
    () =>
      (storyReport?.trend ?? []).map((pt) => ({
        ...pt,
        axisLabel: formatShortDate(pt.date),
      })),
    [storyReport],
  );

  const reportAreaData = useMemo(
    () =>
      (report?.trend ?? []).map((pt) => ({
        ...pt,
        axisLabel: formatShortDate(pt.date),
      })),
    [report],
  );

  const reportBarData = useMemo(
    () =>
      (report?.slotBreakdown ?? []).map((slot) => ({
        label: slot.label,
        value: slot.average,
      })),
    [report],
  );

  const metrics = report?.metrics;

  return (
    <LabShell onQuickLog={() => openAddDialog()} fullBleed>
      {/* Persistent full-bleed scroll-choreographed 3D laboratory canvas */}
      <Suspense fallback={<LabFallback className="fixed inset-0 z-0" />}>
        <LabScene3D
          scrollProgressRef={scrollProgressRef}
          slots={dailyData?.slots ?? []}
          trendPoints={storyReport?.trend ?? []}
          pulseEvent={pulseEvent}
          hasAnyData={hasAnyData}
          onSelectSlot={handleMarkerClick}
        />
      </Suspense>

      {/* Readability veil so ivory typography stays razor-sharp over the 3D canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#061F23]/82 via-[#092D32]/38 to-transparent"
      />

      {/* Quiet right-edge chapter progress indicator (desktop) */}
      <aside
        aria-label="Scene chapters"
        className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex"
      >
        {CHAPTERS.map((ch) => {
          const active = activeChapter === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => jumpToSection(ch.id)}
              className="group flex items-center gap-2.5 text-[11px] font-medium tracking-[0.04em] uppercase"
            >
              <span
                className={cn(
                  'transition-opacity',
                  active ? 'text-jade opacity-100' : 'text-ivory-subtle opacity-0 group-hover:opacity-100',
                )}
              >
                {ch.label}
              </span>
              <span
                className={cn(
                  'block h-1.5 rounded-full transition-all',
                  active ? 'w-6 bg-jade' : 'w-1.5 bg-ivory/35 group-hover:bg-ivory/70',
                )}
              />
            </button>
          );
        })}
      </aside>

      {/* Scrolling semantic HTML chapters layered cleanly over the living 3D world */}
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* CHAPTER 1 — ENTER THE LAB */}
        <section
          id="lab"
          aria-labelledby="lab-heading"
          className="flex min-h-[calc(100vh-4rem)] flex-col justify-between py-12 pb-24 md:pb-16 lg:py-20"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="max-w-xl pt-6 lg:pt-12"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-jade">
              The Living Glucose Lab
            </p>
            <h1
              id="lab-heading"
              className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-ivory sm:text-5xl lg:text-[58px]"
            >
              {latestReading ? (
                <>
                  Your latest check,
                  <br />
                  in calm focus.
                </>
              ) : (
                <>
                  Your lab is ready
                  <br />
                  for its first reading.
                </>
              )}
            </h1>

            {/* Actual latest glucose reading overlay (or uninitialized empty state) */}
            <div className="mt-8 border-l-2 border-jade pl-5">
              {latestReading ? (
                <>
                  <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory-subtle">
                    {SLOT_META[latestReading.timeSlot].label} ·{' '}
                    {formatReadableDate(latestReading.readingDate)}
                  </p>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-5xl font-semibold tracking-[-0.04em] text-ivory tabular-nums sm:text-6xl">
                      {latestReading.valueMgDl}
                    </span>
                    <span className="text-sm font-medium text-jade">mg/dl</span>
                  </div>
                  {latestReading.notes && (
                    <p className="mt-2 text-sm text-ivory-muted">{latestReading.notes}</p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs font-medium uppercase tracking-[0.08em] text-copper">
                    Meter uninitialized
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ivory-muted">
                    No readings recorded yet. Log your first entry (40–600 mg/dl) to illuminate
                    the four daily markers and build your personal timeline.
                  </p>
                </>
              )}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openAddDialog()}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-jade px-6 text-sm font-semibold text-lab-deep shadow-[0_12px_32px_rgba(105,198,169,0.22)] transition-colors hover:bg-jade-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Log a reading
              </button>
              <button
                type="button"
                onClick={() => jumpToSection('moments')}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-lab-border-strong bg-lab-deep/40 px-5 text-sm font-medium text-ivory backdrop-blur-sm transition-colors hover:bg-white/10"
              >
                Skip intro
                <ArrowDown className="h-4 w-4 text-jade" aria-hidden="true" />
              </button>
            </div>
          </motion.div>

          <p className="mt-12 text-xs text-ivory-subtle">
            Scroll to orbit the four daily moments, morph your timeline, and enter the Report
            Observatory.
          </p>
        </section>

        {/* CHAPTER 2 — THE FOUR MOMENTS */}
        <section
          id="moments"
          aria-labelledby="moments-heading"
          className="flex min-h-[92vh] flex-col justify-between py-20 lg:py-28"
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-lg">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                Chapter 02 · Daily Rhythm
              </p>
              <h2
                id="moments-heading"
                className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-4xl"
              >
                The four moments.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ivory-muted">
                Click any glowing 3D marker on the arc — or select a slot below — to log or edit
                that moment. Updates pulse straight to the meter.
              </p>
            </div>

            {/* Date switcher (past dates update both the 3D scene and readings) */}
            <div className="flex items-center gap-2 rounded-full border border-lab-border bg-lab-deep/75 p-1.5 backdrop-blur-md">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => setSelectedDate((d) => addDaysToDateString(d, -1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ivory-muted hover:bg-white/10 hover:text-ivory"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="relative flex items-center px-1">
                <Calendar className="pointer-events-none mr-2 h-3.5 w-3.5 text-jade" />
                <input
                  id="lab-date-picker"
                  type="date"
                  max={today}
                  aria-label="Selected date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs font-medium text-ivory tabular-nums focus:outline-none [color-scheme:dark]"
                />
              </div>
              <button
                type="button"
                aria-label="Next day"
                disabled={selectedDate >= today}
                onClick={() => setSelectedDate((d) => addDaysToDateString(d, 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ivory-muted hover:bg-white/10 hover:text-ivory disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedDate !== today && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(today)}
                  className="rounded-full bg-jade-soft px-2.5 py-1 text-[11px] font-semibold text-jade"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Grounded accessible HTML slot bar complementing the interactive 3D track */}
          <div className="mt-12 space-y-3">
            <div className="flex items-center justify-between text-xs text-ivory-subtle">
              <span className="tabular-nums font-medium text-ivory-muted">
                {completedCount} of 4 slots logged · {formatReadableDate(selectedDate)}
              </span>
              <span>Whole number, 40–600 mg/dl</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(dailyData?.slots ?? []).map((entry) => {
                const meta = SLOT_META[entry.timeSlot];
                const Icon = meta.icon;
                const rec = entry.reading;
                return (
                  <article
                    key={entry.timeSlot}
                    className={cn(
                      'flex flex-col justify-between rounded-2xl border p-4 backdrop-blur-md transition-colors',
                      rec
                        ? 'border-jade-border bg-lab-deep/78'
                        : 'border-dashed border-lab-border bg-lab-deep/45 hover:border-lab-border-strong',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-ivory">
                        <Icon
                          className={cn('h-4 w-4', rec ? 'text-jade' : 'text-ivory-subtle')}
                          aria-hidden="true"
                        />
                        {meta.label}
                      </span>
                      <span
                        className={cn(
                          'h-2 w-2 rounded-full',
                          rec ? 'bg-jade shadow-[0_0_8px_#69C6A9]' : 'border border-ivory-subtle/60',
                        )}
                        aria-hidden="true"
                      />
                    </div>

                    {rec ? (
                      <div className="mt-4 flex items-end justify-between gap-2">
                        <div>
                          <span className="text-3xl font-semibold tracking-[-0.03em] text-ivory tabular-nums">
                            {rec.valueMgDl}
                          </span>
                          <span className="ml-1.5 text-xs text-jade">mg/dl</span>
                          {rec.notes && (
                            <p className="mt-1 line-clamp-1 text-[11px] text-ivory-subtle">
                              {rec.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${meta.label} reading`}
                            onClick={() => openEditDialog(rec)}
                            className="rounded-lg p-1.5 text-ivory-subtle hover:bg-white/10 hover:text-ivory"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${meta.label} reading`}
                            onClick={() => setDeletingTarget(rec)}
                            className="rounded-lg p-1.5 text-ivory-subtle hover:bg-[#b3473e]/25 hover:text-[#f2a29b]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-xs text-ivory-subtle">Empty</span>
                        <button
                          type="button"
                          onClick={() => openAddDialog(entry.timeSlot)}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-lab-border-strong px-3 text-xs font-medium text-ivory transition-colors hover:border-jade hover:text-jade"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Log
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            {loadingDaily && !dailyData && (
              <p className="text-xs text-ivory-subtle">Syncing daily moments...</p>
            )}
          </div>
        </section>

        {/* CHAPTER 3 — FROM SAMPLE TO STORY */}
        <section
          id="story"
          aria-labelledby="story-heading"
          className="flex min-h-[92vh] flex-col justify-center py-20 lg:py-28"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-jade">
                Chapter 03 · From Sample to Story
              </p>
              <h2
                id="story-heading"
                className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-4xl"
              >
                Every logged point shapes your timeline.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ivory-muted">
                The floating droplet breaks into your actual recorded entries. Below is the
                accessible 2D chart and recent log for exact reference.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <a
                href={api.readings.exportCsvUrl()}
                download="sweety-readings.csv"
                className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-lab-border bg-lab-deep/65 px-3.5 text-xs font-medium text-ivory-muted hover:border-lab-border-strong hover:text-ivory"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
              <Link
                to="/readings"
                className="inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-xs font-medium text-ivory hover:bg-white/15"
              >
                Full history
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
            {/* Accessible 2D companion line chart */}
            <div className="rounded-3xl border border-lab-border bg-lab-deep/75 p-5 backdrop-blur-md sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-medium text-ivory">Month-to-date daily average</h3>
                <span className="text-[11px] text-ivory-subtle">Unit: mg/dl</span>
              </div>
              {storyReport && storyReport.metrics.count > 0 ? (
                <div
                  className="h-[260px] w-full"
                  role="img"
                  aria-label="Month-to-date daily average glucose trend in mg/dl"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={storyChartData} margin={{ top: 10, right: 12, left: -12, bottom: 2 }}>
                      <defs>
                        <linearGradient id="labJadeFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#69C6A9" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#69C6A9" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(247,244,237,0.08)" />
                      <XAxis
                        dataKey="axisLabel"
                        minTickGap={28}
                        tick={{ fill: '#92B0AC', fontSize: 11 }}
                        axisLine={{ stroke: 'rgba(247,244,237,0.14)' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[
                          (min: number) => Math.max(40, Math.floor((min - 12) / 10) * 10),
                          (max: number) => Math.min(600, Math.ceil((max + 12) / 10) * 10),
                        ]}
                        tick={{ fill: '#92B0AC', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<LabChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="average"
                        stroke="#69C6A9"
                        strokeWidth={2.2}
                        fill="url(#labJadeFill)"
                        connectNulls
                        dot={{ r: 2.5, fill: '#D39A6A', strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: '#69C6A9', stroke: '#061F23', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-lab-border text-center">
                  <p className="text-sm font-medium text-ivory-muted">No readings in this month yet</p>
                  <p className="mt-1 text-xs text-ivory-subtle">
                    Entries you record will appear along both this chart and the 3D timeline.
                  </p>
                </div>
              )}
            </div>

            {/* Clean recent readings list with Edit & Delete */}
            <div className="rounded-3xl border border-lab-border bg-lab-deep/75 backdrop-blur-md">
              <div className="border-b border-lab-border px-5 py-4">
                <h3 className="text-sm font-medium text-ivory">Recent entries</h3>
              </div>
              {recentReadings.length > 0 ? (
                <ul className="divide-y divide-lab-border">
                  {recentReadings.slice(0, 5).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ivory">
                          {SLOT_META[item.timeSlot].label}
                        </p>
                        <p className="text-[11px] text-ivory-subtle tabular-nums">
                          {formatReadableDate(item.readingDate)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold text-jade tabular-nums">
                          {item.valueMgDl} <span className="text-[11px] font-normal text-ivory-subtle">mg/dl</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit ${SLOT_META[item.timeSlot].label} reading on ${item.readingDate}`}
                          onClick={() => openEditDialog(item)}
                          className="rounded-lg p-1 text-ivory-subtle hover:bg-white/10 hover:text-ivory"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${SLOT_META[item.timeSlot].label} reading on ${item.readingDate}`}
                          onClick={() => setDeletingTarget(item)}
                          className="rounded-lg p-1 text-ivory-subtle hover:bg-[#b3473e]/25 hover:text-[#f2a29b]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-5 py-12 text-center text-xs text-ivory-subtle">
                  No readings logged yet.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* CHAPTER 4 — REPORT OBSERVATORY */}
        <section
          id="observatory"
          aria-labelledby="observatory-heading"
          className="flex min-h-[96vh] flex-col justify-center py-20 pb-28 lg:py-28"
        >
          <Tabs.Root
            value={reportTab}
            onValueChange={(v) => setReportTab(v as ReportType)}
            className="space-y-10"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-copper">
                  Chapter 04 · Report Observatory
                </p>
                <h2
                  id="observatory-heading"
                  className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ivory sm:text-4xl"
                >
                  A quiet look at your pattern.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Tabs.List
                  aria-label="Observatory report period"
                  className="inline-flex rounded-full border border-lab-border bg-lab-deep/75 p-1 backdrop-blur-md"
                >
                  {REPORT_TABS.map((tab) => {
                    const active = reportTab === tab.value;
                    return (
                      <Tabs.Trigger
                        key={tab.value}
                        value={tab.value}
                        className="relative rounded-full px-3.5 py-1.5 text-xs font-medium text-ivory-subtle transition-colors data-[state=active]:text-lab-deep hover:text-ivory whitespace-nowrap"
                      >
                        {active && (
                          <motion.span
                            layoutId="observatoryTabPill"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-full bg-jade"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </Tabs.Trigger>
                    );
                  })}
                </Tabs.List>

                <input
                  type="date"
                  max={today}
                  aria-label="Report reference date"
                  value={reportDate}
                  onChange={(e) => e.target.value && setReportDate(e.target.value)}
                  className="h-9 rounded-full border border-lab-border bg-lab-deep/75 px-3.5 text-xs font-medium text-ivory tabular-nums [color-scheme:dark] focus:border-jade focus:outline-none"
                />
              </div>
            </div>

            {report && (
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory-subtle tabular-nums">
                Selected period:{' '}
                <span className="text-ivory">
                  {report.startDate === report.endDate
                    ? formatReadableDate(report.startDate)
                    : `${formatReadableDate(report.startDate)} – ${formatReadableDate(report.endDate)}`}
                </span>
              </p>
            )}

            {/* Editorial hero metric layout: ONE prominent average + 3 restrained companions */}
            <div className="grid grid-cols-1 items-end gap-8 border-y border-lab-border py-8 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-ivory-subtle">
                  Average glucose
                </p>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-6xl font-semibold leading-none tracking-[-0.045em] text-ivory tabular-nums sm:text-7xl">
                    {loadingReport || metrics?.average === null || metrics?.average === undefined
                      ? '—'
                      : metrics.average.toFixed(1)}
                  </span>
                  {metrics?.average !== null && metrics?.average !== undefined && (
                    <span className="text-lg font-medium text-jade">mg/dl</span>
                  )}
                </div>
                <p className="mt-2 text-xs text-ivory-subtle">
                  {metrics && metrics.count > 0
                    ? 'Rounded to one decimal place from your logged entries.'
                    : 'No readings recorded for this period yet.'}
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-5 tabular-nums">
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ivory-subtle">
                    Highest
                  </dt>
                  <dd className="mt-1.5 text-2xl font-semibold text-ivory sm:text-3xl">
                    {metrics?.highest ?? '—'}
                  </dd>
                  <span className="text-[11px] text-ivory-subtle">mg/dl</span>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ivory-subtle">
                    Lowest
                  </dt>
                  <dd className="mt-1.5 text-2xl font-semibold text-ivory sm:text-3xl">
                    {metrics?.lowest ?? '—'}
                  </dd>
                  <span className="text-[11px] text-ivory-subtle">mg/dl</span>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ivory-subtle">
                    Count
                  </dt>
                  <dd className="mt-1.5 text-2xl font-semibold text-jade sm:text-3xl">
                    {metrics?.count ?? 0}
                  </dd>
                  <span className="text-[11px] text-ivory-subtle">entries</span>
                </div>
              </dl>
            </div>

            {/* Report visualization */}
            <div className="rounded-3xl border border-lab-border bg-lab-deep/75 p-5 backdrop-blur-md sm:p-6">
              {!report || report.metrics.count === 0 ? (
                <div className="flex h-[240px] flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium text-ivory-muted">
                    No readings recorded in this period
                  </p>
                  <p className="mt-1 text-xs text-ivory-subtle">
                    Choose another date range or log a reading to populate this observatory view.
                  </p>
                </div>
              ) : reportTab === 'daily' ? (
                <div className="h-[250px] w-full" role="img" aria-label="Daily readings by time slot">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={reportBarData} margin={{ top: 10, right: 12, left: -12, bottom: 2 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(247,244,237,0.08)" />
                      <XAxis dataKey="label" tick={{ fill: '#C2D4D2', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis
                        domain={[0, (max: number) => Math.max(180, Math.ceil((max + 20) / 20) * 20)]}
                        tick={{ fill: '#92B0AC', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<LabChartTooltip />} cursor={{ fill: 'rgba(105,198,169,0.08)' }} />
                      <Bar dataKey="value" fill="#69C6A9" radius={[8, 8, 2, 2]} maxBarSize={56} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[250px] w-full" role="img" aria-label="Report period daily average chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={reportAreaData} margin={{ top: 10, right: 12, left: -12, bottom: 2 }}>
                      <defs>
                        <linearGradient id="obsCopperFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D39A6A" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#69C6A9" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(247,244,237,0.08)" />
                      <XAxis dataKey="axisLabel" minTickGap={28} tick={{ fill: '#92B0AC', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis
                        domain={[
                          (min: number) => Math.max(40, Math.floor((min - 12) / 10) * 10),
                          (max: number) => Math.min(600, Math.ceil((max + 12) / 10) * 10),
                        ]}
                        tick={{ fill: '#92B0AC', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<LabChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="average"
                        stroke="#D39A6A"
                        strokeWidth={2.2}
                        fill="url(#obsCopperFill)"
                        connectNulls
                        dot={{ r: 2.5, fill: '#69C6A9', strokeWidth: 0 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Daily readings list when Daily tab is selected */}
            {reportTab === 'daily' && report?.readings && report.readings.length > 0 && (
              <div className="divide-y divide-lab-border rounded-2xl border border-lab-border bg-lab-deep/75 backdrop-blur-md">
                {report.readings.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-5 py-3.5 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-jade-soft px-2.5 py-0.5 text-xs font-medium text-jade">
                        {SLOT_META[entry.timeSlot].label}
                      </span>
                      {entry.notes && <span className="text-xs text-ivory-subtle">{entry.notes}</span>}
                    </div>
                    <span className="font-semibold text-ivory tabular-nums">
                      {entry.valueMgDl} <span className="text-xs font-normal text-ivory-subtle">mg/dl</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-ivory-subtle">
                Sweety tracks personal blood glucose logs for record-keeping only and does not
                provide medical advice, ranges, or diagnoses.
              </p>
              <Link
                to="/reports"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-jade hover:underline"
              >
                Open standalone reports view
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Tabs.Root>
        </section>
      </div>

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
    </LabShell>
  );
}
