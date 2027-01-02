import * as Tabs from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import { CalendarRange } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-8"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-copper">
            Report Observatory
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">Reports</h1>
          <p className="mt-1 text-sm text-ivory-muted">
            Descriptive summaries across daily, month-to-date, and previous calendar month windows.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="report-ref-date"
            className="text-xs font-medium text-ivory-subtle whitespace-nowrap"
          >
            {activeTab === 'daily' ? 'Date' : 'As of'}
          </label>
          <input
            id="report-ref-date"
            type="date"
            max={today}
            value={referenceDate}
            onChange={(e) => e.target.value && setReferenceDate(e.target.value)}
            className="h-9 rounded-full border border-lab-border bg-lab-deep/75 px-3.5 text-xs font-medium text-ivory tabular-nums [color-scheme:dark] focus:border-jade focus:outline-none"
          />
        </div>
      </header>

      <Tabs.Root
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as ReportType)}
        className="space-y-8"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs.List
            aria-label="Report period"
            className="inline-flex rounded-full border border-lab-border bg-lab-deep/75 p-1 backdrop-blur-md"
          >
            {REPORT_TABS.map((tab) => {
              const isActive = activeTab === tab.value;
              return (
                <Tabs.Trigger
                  key={tab.value}
                  value={tab.value}
                  className="relative rounded-full px-3.5 py-1.5 text-xs font-medium text-ivory-subtle transition-colors data-[state=active]:text-lab-deep hover:text-ivory whitespace-nowrap sm:px-4"
                >
                  {isActive && (
                    <motion.span
                      layoutId="reportTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-jade"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>

          {report && !loading && (
            <div className="inline-flex items-center gap-2 rounded-full border border-lab-border bg-lab-deep/65 px-3.5 py-1.5 text-xs text-ivory-muted tabular-nums">
              <CalendarRange className="h-3.5 w-3.5 text-jade" aria-hidden="true" />
              <span>
                {report.startDate === report.endDate
                  ? formatReadableDate(report.startDate)
                  : `${formatReadableDate(report.startDate)} – ${formatReadableDate(report.endDate)}`}
              </span>
            </div>
          )}
        </div>

        {error ? (
          <div className="rounded-2xl border border-[#b3473e]/40 bg-[#b3473e]/15 px-5 py-4 text-sm text-[#f2a29b]">
            {error}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Editorial prominent average + 3 restrained companion metrics */}
            <div className="grid grid-cols-1 items-end gap-8 border-y border-lab-border py-8 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-ivory-subtle">
                  Average glucose
                </p>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-6xl font-semibold leading-none tracking-[-0.045em] text-ivory tabular-nums sm:text-7xl">
                    {loading || metrics?.average === null || metrics?.average === undefined
                      ? '—'
                      : metrics.average.toFixed(1)}
                  </span>
                  {!loading && metrics?.average !== null && metrics?.average !== undefined && (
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
                    {loading ? '—' : (metrics?.highest ?? '—')}
                  </dd>
                  <span className="text-[11px] text-ivory-subtle">mg/dl</span>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ivory-subtle">
                    Lowest
                  </dt>
                  <dd className="mt-1.5 text-2xl font-semibold text-ivory sm:text-3xl">
                    {loading ? '—' : (metrics?.lowest ?? '—')}
                  </dd>
                  <span className="text-[11px] text-ivory-subtle">mg/dl</span>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ivory-subtle">
                    Count
                  </dt>
                  <dd className="mt-1.5 text-2xl font-semibold text-jade sm:text-3xl">
                    {loading ? '—' : (metrics?.count ?? 0)}
                  </dd>
                  <span className="text-[11px] text-ivory-subtle">entries</span>
                </div>
              </dl>
            </div>

            <section className="rounded-3xl border border-lab-border bg-lab-deep/75 p-5 backdrop-blur-md sm:p-6">
              <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-medium text-ivory">
                    {activeTab === 'daily' ? 'Readings by time slot' : 'Daily average trend'}
                  </h2>
                  <p className="text-xs text-ivory-subtle">
                    {activeTab === 'daily'
                      ? 'Individual recorded values (mg/dl) for the selected date.'
                      : 'Mean daily glucose value (mg/dl) across the selected calendar window.'}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-ivory-subtle">Unit: mg/dl</span>
              </div>

              {loading || !report ? (
                <div className="h-[270px] w-full animate-pulse rounded-xl bg-white/5" />
              ) : (
                <TrendChart report={report} />
              )}
            </section>

            {/* Daily readings list */}
            {activeTab === 'daily' && !loading && report && (
              <section className="overflow-hidden rounded-2xl border border-lab-border bg-lab-deep/75 backdrop-blur-md">
                <div className="border-b border-lab-border px-5 py-3.5">
                  <h2 className="text-sm font-medium text-ivory">Readings on this date</h2>
                </div>
                {report.readings && report.readings.length > 0 ? (
                  <ul className="divide-y divide-lab-border">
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
                            <span className="inline-flex items-center rounded-full bg-jade-soft px-2.5 py-0.5 text-xs font-medium text-jade">
                              {slotMeta?.label ?? entry.timeSlot}
                            </span>
                            {entry.notes && (
                              <span className="text-xs text-ivory-muted">{entry.notes}</span>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-ivory tabular-nums">
                            {entry.valueMgDl}{' '}
                            <span className="text-xs font-normal text-ivory-subtle">mg/dl</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-5 py-10 text-center">
                    <p className="text-sm font-medium text-ivory-muted">
                      No readings recorded for this date
                    </p>
                    <p className="mt-1 text-xs text-ivory-subtle">
                      Log a reading to populate daily metrics and entries.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Slot breakdown table / mobile cards */}
            <section className="overflow-hidden rounded-2xl border border-lab-border bg-lab-deep/75 backdrop-blur-md">
              <div className="border-b border-lab-border px-5 py-3.5">
                <h2 className="text-sm font-medium text-ivory">Breakdown by time slot</h2>
              </div>
              {loading || !report ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-6 animate-pulse rounded bg-white/5" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-lab-border bg-white/[0.03] text-[11px] font-semibold uppercase tracking-[0.06em] text-ivory-subtle">
                          <th className="px-5 py-3">Time slot</th>
                          <th className="px-5 py-3 text-right">Average</th>
                          <th className="px-5 py-3 text-right">Lowest</th>
                          <th className="px-5 py-3 text-right">Highest</th>
                          <th className="px-5 py-3 text-right">Count</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-lab-border tabular-nums">
                        {report.slotBreakdown.map((row) => (
                          <tr key={row.timeSlot} className="hover:bg-white/[0.03]">
                            <td className="px-5 py-3 font-medium text-ivory">{row.label}</td>
                            <td className="px-5 py-3 text-right text-jade font-medium">
                              {row.average !== null ? `${row.average.toFixed(1)} mg/dl` : '—'}
                            </td>
                            <td className="px-5 py-3 text-right text-ivory-muted">
                              {row.lowest !== null ? `${row.lowest} mg/dl` : '—'}
                            </td>
                            <td className="px-5 py-3 text-right text-ivory-muted">
                              {row.highest !== null ? `${row.highest} mg/dl` : '—'}
                            </td>
                            <td className="px-5 py-3 text-right text-ivory-muted">{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ul className="divide-y divide-lab-border sm:hidden tabular-nums">
                    {report.slotBreakdown.map((row) => (
                      <li key={row.timeSlot} className="space-y-2.5 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-ivory">{row.label}</span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-ivory-muted">
                            {row.count} {row.count === 1 ? 'entry' : 'entries'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-xs">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.04em] text-ivory-subtle">
                              Avg
                            </p>
                            <p className="mt-0.5 font-semibold text-jade">
                              {row.average !== null ? `${row.average.toFixed(1)}` : '—'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.04em] text-ivory-subtle">
                              Low
                            </p>
                            <p className="mt-0.5 font-medium text-ivory-muted">
                              {row.lowest !== null ? `${row.lowest}` : '—'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.04em] text-ivory-subtle">
                              High
                            </p>
                            <p className="mt-0.5 font-medium text-ivory-muted">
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

            <p className="text-xs leading-relaxed text-ivory-subtle">
              Note: Metrics shown above are descriptive summaries of your logged numbers only and
              do not constitute a medical assessment or diagnosis.
            </p>
          </div>
        )}
      </Tabs.Root>
    </motion.div>
  );
}
