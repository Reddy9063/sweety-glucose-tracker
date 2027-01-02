import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import { Activity, CalendarRange, Hash, TrendingDown, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MetricCard } from '@/components/MetricCard';
import { MetricGridSkeleton, Skeleton } from '@/components/Skeletons';
import { TrendChart } from '@/components/TrendChart';
import { api, ApiError } from '@/lib/api';
import { formatReadableDate, getLocalTodayString } from '@/lib/date';
import type { ReportResponse, ReportType } from '@/types';

const REPORT_TABS: Array<{ value: ReportType; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'month-to-date', label: 'Month-to-Date' },
  { value: 'previous-month', label: 'Monthly (Previous)' },
];

export function ReportsPage() {
  const today = getLocalTodayString();
  const [activeTab, setActiveTab] = useState<ReportType>('month-to-date');
  const [referenceDate, setReferenceDate] = useState(today);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async (tab: ReportType, date: string) => {
    setLoading(true);
    setError('');
    try {
      const res =
        tab === 'daily'
          ? await api.reports.daily(date)
          : tab === 'month-to-date'
            ? await api.reports.monthToDate(date)
            : await api.reports.previousMonth(date);
      setReport(res.report);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport(activeTab, referenceDate);
  }, [activeTab, referenceDate, loadReport]);

  const metrics = report?.metrics;
  const formatWhole = (v: number | null | undefined) =>
    v === null || v === undefined ? '—' : String(v);
  const formatAverage = (v: number | null | undefined) =>
    v === null || v === undefined ? '—' : v.toFixed(1);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-ink-tertiary">
            Summaries
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-[28px]">
            Reports
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Review descriptive statistics across daily, month-to-date, and previous calendar month
            windows.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="report-ref-date" className="text-xs font-medium text-ink-secondary whitespace-nowrap">
            {activeTab === 'daily' ? 'Date' : 'As of'}
          </label>
          <input
            id="report-ref-date"
            type="date"
            max={today}
            value={referenceDate}
            onChange={(e) => e.target.value && setReferenceDate(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink tabular-nums focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage/15"
          />
        </div>
      </header>

      <Tabs.Root
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as ReportType)}
        className="space-y-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs.List
            aria-label="Report period"
            className="inline-flex rounded-xl border border-border bg-surface-muted p-1"
          >
            {REPORT_TABS.map((tab) => {
              const isActive = activeTab === tab.value;
              return (
                <Tabs.Trigger
                  key={tab.value}
                  value={tab.value}
                  className="relative rounded-lg px-3.5 py-2 text-xs font-medium transition-colors data-[state=active]:text-ink data-[state=inactive]:text-ink-secondary hover:text-ink whitespace-nowrap sm:px-4"
                >
                  {isActive && (
                    <motion.span
                      layoutId="reportTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-surface shadow-[0_1px_2px_rgba(30,36,33,0.08)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>

          {report && !loading && (
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-ink-secondary tabular-nums">
              <CalendarRange className="h-3.5 w-3.5 text-sage" aria-hidden="true" />
              <span>
                {report.startDate === report.endDate
                  ? formatReadableDate(report.startDate)
                  : `${formatReadableDate(report.startDate, { month: 'short', day: 'numeric', year: 'numeric' })} – ${formatReadableDate(report.endDate, { month: 'short', day: 'numeric', year: 'numeric' })}`}
              </span>
            </div>
          )}
        </div>

        {error ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft px-5 py-4 text-sm text-danger">
            {error}
          </div>
        ) : (
          <div className="space-y-6">
            {/* 4 Readable metric cards */}
            {loading ? (
              <MetricGridSkeleton />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <MetricCard
                  label="Average"
                  value={formatAverage(metrics?.average)}
                  unit={metrics?.average !== null ? 'mg/dl' : undefined}
                  caption="Rounded to 1 decimal place"
                  icon={Activity}
                  index={0}
                />
                <MetricCard
                  label="Lowest"
                  value={formatWhole(metrics?.lowest)}
                  unit={metrics?.lowest !== null ? 'mg/dl' : undefined}
                  caption="Minimum logged value"
                  icon={TrendingDown}
                  index={1}
                />
                <MetricCard
                  label="Highest"
                  value={formatWhole(metrics?.highest)}
                  unit={metrics?.highest !== null ? 'mg/dl' : undefined}
                  caption="Maximum logged value"
                  icon={TrendingUp}
                  index={2}
                />
                <MetricCard
                  label="Reading count"
                  value={String(metrics?.count ?? 0)}
                  caption={
                    (metrics?.count ?? 0) === 0
                      ? 'No readings in this window'
                      : (metrics?.count ?? 0) === 1
                        ? '1 entry in this window'
                        : `${metrics?.count ?? 0} entries in this window`
                  }
                  icon={Hash}
                  index={3}
                />
              </div>
            )}

            {/* Trend chart panel */}
            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    {activeTab === 'daily' ? 'Readings by time slot' : 'Daily average trend'}
                  </h2>
                  <p className="text-xs text-ink-tertiary">
                    {activeTab === 'daily'
                      ? 'Individual recorded values (mg/dl) for the selected date.'
                      : 'Mean daily glucose value (mg/dl) across the selected calendar window.'}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-ink-tertiary">Unit: mg/dl</span>
              </div>

              {loading || !report ? (
                <Skeleton className="h-[270px] w-full rounded-xl" />
              ) : (
                <TrendChart report={report} />
              )}
            </section>

            {/* Daily readings list (explicitly lists each reading with its slot) */}
            {activeTab === 'daily' && !loading && report && (
              <section className="overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="border-b border-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-ink">Readings on this date</h2>
                </div>
                {report.readings && report.readings.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {report.readings.map((entry) => {
                      const slotMeta = report.slotBreakdown.find(
                        (s) => s.timeSlot === entry.timeSlot,
                      );
                      return (
                        <li
                          key={entry.id}
                          className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">
                              {slotMeta?.label ?? entry.timeSlot}
                            </span>
                            {entry.notes && (
                              <span className="text-xs text-ink-secondary">{entry.notes}</span>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-ink tabular-nums">
                            {entry.valueMgDl}{' '}
                            <span className="text-xs font-normal text-ink-tertiary">mg/dl</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-5 py-10 text-center">
                    <p className="text-sm font-medium text-ink-secondary">
                      No readings recorded for this date
                    </p>
                    <p className="mt-1 text-xs text-ink-tertiary">
                      Log a reading on the Overview page to populate daily metrics and entries.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Time slot breakdown table */}
            <section className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="border-b border-border px-5 py-3.5">
                <h2 className="text-sm font-semibold text-ink">Breakdown by time slot</h2>
              </div>
              {loading || !report ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-6 w-full" />
                  ))}
                </div>
              ) : (
                <>
                  {/* Desktop / tablet table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-canvas/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-tertiary">
                          <th className="px-5 py-3">Time slot</th>
                          <th className="px-5 py-3 text-right">Average</th>
                          <th className="px-5 py-3 text-right">Lowest</th>
                          <th className="px-5 py-3 text-right">Highest</th>
                          <th className="px-5 py-3 text-right">Count</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {report.slotBreakdown.map((row) => (
                          <tr key={row.timeSlot} className="hover:bg-canvas/40">
                            <td className="px-5 py-3 font-medium text-ink">{row.label}</td>
                            <td className="px-5 py-3 text-right text-ink">
                              {row.average !== null ? `${row.average.toFixed(1)} mg/dl` : '—'}
                            </td>
                            <td className="px-5 py-3 text-right text-ink-secondary">
                              {row.lowest !== null ? `${row.lowest} mg/dl` : '—'}
                            </td>
                            <td className="px-5 py-3 text-right text-ink-secondary">
                              {row.highest !== null ? `${row.highest} mg/dl` : '—'}
                            </td>
                            <td className="px-5 py-3 text-right text-ink-secondary">{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile stacked breakdown cards (zero horizontal overflow) */}
                  <ul className="divide-y divide-border sm:hidden tabular-nums">
                    {report.slotBreakdown.map((row) => (
                      <li key={row.timeSlot} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-ink">{row.label}</span>
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                            {row.count} {row.count === 1 ? 'entry' : 'entries'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-canvas/70 px-3 py-2 text-xs">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.04em] text-ink-tertiary">
                              Avg
                            </p>
                            <p className="mt-0.5 font-semibold text-ink">
                              {row.average !== null ? `${row.average.toFixed(1)}` : '—'}
                              {row.average !== null && (
                                <span className="ml-0.5 font-normal text-ink-tertiary">mg/dl</span>
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.04em] text-ink-tertiary">
                              Low
                            </p>
                            <p className="mt-0.5 font-medium text-ink-secondary">
                              {row.lowest !== null ? `${row.lowest}` : '—'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.04em] text-ink-tertiary">
                              High
                            </p>
                            <p className="mt-0.5 font-medium text-ink-secondary">
                              {row.highest !== null ? `${row.highest}` : '—'}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <p className="text-xs leading-relaxed text-ink-tertiary">
              Note: Metrics shown above are descriptive summaries of your logged numbers only and
              do not constitute a medical assessment or diagnosis.
            </p>
          </div>
        )}
      </Tabs.Root>
    </motion.div>
  );
}
