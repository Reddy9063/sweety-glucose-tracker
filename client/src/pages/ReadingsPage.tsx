import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DeleteConfirmDialog } from '@/components/DeleteConfirmDialog';
import { ReadingDialog } from '@/components/ReadingDialog';
import { useToast } from '@/components/Toast';
import { Select } from '@/components/ui/Select';
import { api, ApiError } from '@/lib/api';
import { formatReadableDate, getLocalTodayString } from '@/lib/date';
import { ORDERED_SLOTS, SLOT_META } from '@/lib/slots';
import type { GlucoseReading, PaginatedReadingsResponse, TimeSlot } from '@/types';

const PAGE_SIZE = 15;

export function ReadingsPage() {
  const toast = useToast();
  const today = getLocalTodayString();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [slot, setSlot] = useState<TimeSlot | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedReadingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReading, setEditingReading] = useState<GlucoseReading | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<GlucoseReading | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadReadings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.readings.list({
        search: debouncedSearch || undefined,
        slot: slot || undefined,
        from: from || undefined,
        to: to || undefined,
        sort,
        page,
        limit: PAGE_SIZE,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load readings.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, slot, from, to, sort, page]);

  useEffect(() => {
    void loadReadings();
  }, [loadReadings]);

  const hasFilters = Boolean(debouncedSearch || slot || from || to);

  function clearFilters() {
    setSearch('');
    setDebouncedSearch('');
    setSlot('');
    setFrom('');
    setTo('');
    setPage(1);
  }

  async function handleSave(payload: {
    readingDate: string;
    timeSlot: TimeSlot;
    valueMgDl: number;
    notes: string | null;
  }) {
    if (editingReading) {
      await api.readings.update(editingReading.id, payload);
      toast.success('Reading updated');
    } else {
      await api.readings.create(payload);
      toast.success('Reading logged');
    }
    await loadReadings();
  }

  async function handleDelete(reading: GlucoseReading) {
    setDeleting(true);
    try {
      await api.readings.delete(reading.id);
      toast.success('Reading deleted');
      setDeletingTarget(null);
      await loadReadings();
    } catch (err) {
      toast.error('Delete failed', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  const exportUrl = api.readings.exportCsvUrl({
    search: debouncedSearch || undefined,
    slot: slot || undefined,
    from: from || undefined,
    to: to || undefined,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="space-y-6"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-jade">
            Reading Archive
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-ivory">
            History
          </h1>
          <p className="mt-1 text-sm text-ivory-muted">
            Search, filter, edit, or export your logged glucose entries (40–600 mg/dl).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href={exportUrl}
            download="sweety-readings.csv"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-lab-border-strong bg-lab-deep/60 px-4 text-xs font-medium text-ivory transition-colors hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5 text-jade" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => {
              setEditingReading(null);
              setDialogOpen(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-jade px-4 text-xs font-semibold text-lab-deep transition-colors hover:bg-jade-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Log reading
          </button>
        </div>
      </header>

      {/* Filter toolbar */}
      <section
        aria-label="Filter readings"
        className="space-y-3 rounded-2xl border border-lab-border bg-lab-deep/75 p-4 backdrop-blur-md"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-1 sm:col-span-2 lg:col-span-4">
            <label htmlFor="filter-search" className="block text-[11px] font-medium text-ivory-subtle">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory-subtle" />
              <input
                id="filter-search"
                aria-label="Search readings"
                placeholder="Notes, value, or date..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full rounded-lg border border-lab-border bg-lab-surface pl-9 pr-3 text-sm text-ivory placeholder:text-ivory-subtle/70 focus:border-jade focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="filter-slot" className="block text-[11px] font-medium text-ivory-subtle">
              Time slot
            </label>
            <Select
              id="filter-slot"
              ariaLabel="Filter by time slot"
              value={slot || 'ALL'}
              onValueChange={(value) => {
                setSlot(value === 'ALL' ? '' : (value as TimeSlot));
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'All slots' },
                ...ORDERED_SLOTS.map((s) => ({ value: s.value, label: s.label })),
              ]}
              className="border-lab-border bg-lab-surface text-ivory hover:border-lab-border-strong focus:border-jade"
            />
          </div>

          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="filter-from" className="block text-[11px] font-medium text-ivory-subtle">
              From date
            </label>
            <input
              id="filter-from"
              type="date"
              max={today}
              aria-label="From date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-lab-border bg-lab-surface px-3 text-sm text-ivory tabular-nums [color-scheme:dark] focus:border-jade focus:outline-none"
            />
          </div>

          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="filter-to" className="block text-[11px] font-medium text-ivory-subtle">
              To date
            </label>
            <input
              id="filter-to"
              type="date"
              max={today}
              aria-label="To date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-lab-border bg-lab-surface px-3 text-sm text-ivory tabular-nums [color-scheme:dark] focus:border-jade focus:outline-none"
            />
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-2">
            <label htmlFor="filter-sort" className="block text-[11px] font-medium text-ivory-subtle">
              Sort by
            </label>
            <Select
              id="filter-sort"
              ariaLabel="Sort readings"
              value={sort}
              onValueChange={(value) => {
                setSort(value as typeof sort);
                setPage(1);
              }}
              options={[
                { value: 'newest', label: 'Newest' },
                { value: 'oldest', label: 'Oldest' },
                { value: 'highest', label: 'Highest' },
                { value: 'lowest', label: 'Lowest' },
              ]}
              className="border-lab-border bg-lab-surface text-ivory hover:border-lab-border-strong focus:border-jade"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ivory-subtle">
          <span className="tabular-nums">
            {data
              ? `${data.pagination.total} ${data.pagination.total === 1 ? 'reading' : 'readings'}`
              : 'Loading...'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-medium text-jade hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Readings list / table */}
      <section className="overflow-hidden rounded-2xl border border-lab-border bg-lab-deep/75 backdrop-blur-md">
        {error ? (
          <div className="px-6 py-8 text-center text-sm text-[#f2a29b]">{error}</div>
        ) : loading ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-white/5" />
            ))}
          </div>
        ) : !data || data.readings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-ivory">
              {hasFilters ? 'No readings match your filters' : 'No readings logged yet'}
            </p>
            <p className="mt-1 text-xs text-ivory-subtle">
              {hasFilters
                ? 'Try adjusting the date range, time slot, or search query.'
                : 'Log your first glucose reading to build your personal history.'}
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-9 items-center rounded-full border border-lab-border-strong px-4 text-xs font-medium text-ivory hover:bg-white/10"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingReading(null);
                    setDialogOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-jade px-4 text-xs font-semibold text-lab-deep hover:bg-jade-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log first reading
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-lab-border bg-white/[0.03] text-[11px] font-semibold uppercase tracking-[0.06em] text-ivory-subtle">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Time slot</th>
                    <th className="px-5 py-3">Value</th>
                    <th className="px-5 py-3">Notes</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-lab-border">
                  {data.readings.map((item) => {
                    const meta = SLOT_META[item.timeSlot];
                    return (
                      <tr key={item.id} className="transition-colors hover:bg-white/[0.03]">
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium text-ivory tabular-nums">
                          {formatReadableDate(item.readingDate)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <span className="inline-flex items-center rounded-full bg-jade-soft px-2.5 py-0.5 text-xs font-medium text-jade">
                            {meta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 tabular-nums">
                          <span className="text-[15px] font-semibold text-ivory">
                            {item.valueMgDl}
                          </span>{' '}
                          <span className="text-xs text-ivory-subtle">mg/dl</span>
                        </td>
                        <td className="max-w-xs truncate px-5 py-3.5 text-xs text-ivory-muted">
                          {item.notes || <span className="text-ivory-subtle/60">—</span>}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${meta.label} reading on ${item.readingDate}`}
                              onClick={() => {
                                setEditingReading(item);
                                setDialogOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-ivory-subtle hover:bg-white/10 hover:text-ivory"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${meta.label} reading on ${item.readingDate}`}
                              onClick={() => setDeletingTarget(item)}
                              className="rounded-lg p-1.5 text-ivory-subtle hover:bg-[#b3473e]/25 hover:text-[#f2a29b]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-lab-border md:hidden">
              {data.readings.map((item) => {
                const meta = SLOT_META[item.timeSlot];
                return (
                  <li key={item.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-ivory-subtle tabular-nums">
                          {formatReadableDate(item.readingDate)}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="text-xl font-semibold text-ivory tabular-nums">
                            {item.valueMgDl}
                            <span className="ml-1 text-xs font-normal text-ivory-subtle">mg/dl</span>
                          </span>
                          <span className="inline-flex items-center rounded-full bg-jade-soft px-2 py-0.5 text-[11px] font-medium text-jade">
                            {meta.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${meta.label} reading`}
                          onClick={() => {
                            setEditingReading(item);
                            setDialogOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-ivory-subtle hover:bg-white/10 hover:text-ivory"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${meta.label} reading`}
                          onClick={() => setDeletingTarget(item)}
                          className="rounded-lg p-1.5 text-ivory-subtle hover:bg-[#b3473e]/25 hover:text-[#f2a29b]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {item.notes && (
                      <p className="mt-2 text-xs leading-relaxed text-ivory-muted">{item.notes}</p>
                    )}
                  </li>
                );
              })}
            </ul>

            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-lab-border px-5 py-3 text-xs text-ivory-subtle">
                <span className="tabular-nums">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-lab-border px-3 text-xs text-ivory hover:bg-white/10 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-lab-border px-3 text-xs text-ivory hover:bg-white/10 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <ReadingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingReading={editingReading}
        onSubmit={handleSave}
      />

      <DeleteConfirmDialog
        reading={deletingTarget}
        deleting={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={handleDelete}
      />
    </motion.div>
  );
}
