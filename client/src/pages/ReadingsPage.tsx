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
import { TableSkeleton } from '@/components/Skeletons';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-ink-tertiary">
            History
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-[28px]">
            Readings
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Browse, filter, edit, or export your logged glucose entries.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" asChild>
            <a href={exportUrl} download="sweety-readings.csv">
              <Download className="h-4 w-4" />
              Export CSV
            </a>
          </Button>
          <Button
            onClick={() => {
              setEditingReading(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Log reading
          </Button>
        </div>
      </header>

      {/* Filter toolbar */}
      <section
        aria-label="Filter readings"
        className="rounded-2xl border border-border bg-surface p-4 space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-1 sm:col-span-2 lg:col-span-4">
            <label htmlFor="filter-search" className="block text-[11px] font-medium text-ink-tertiary">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-tertiary" />
              <Input
                id="filter-search"
                aria-label="Search readings"
                placeholder="Notes, value, or date..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="filter-slot" className="block text-[11px] font-medium text-ink-tertiary">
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
            />
          </div>

          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="filter-from" className="block text-[11px] font-medium text-ink-tertiary">
              From date
            </label>
            <Input
              id="filter-from"
              type="date"
              max={today}
              aria-label="From date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="space-y-1 lg:col-span-2">
            <label htmlFor="filter-to" className="block text-[11px] font-medium text-ink-tertiary">
              To date
            </label>
            <Input
              id="filter-to"
              type="date"
              max={today}
              aria-label="To date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-2">
            <label htmlFor="filter-sort" className="block text-[11px] font-medium text-ink-tertiary">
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
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ink-tertiary">
          <span className="tabular-nums">
            {data ? `${data.pagination.total} ${data.pagination.total === 1 ? 'reading' : 'readings'}` : 'Loading...'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-medium text-sage hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Readings list / table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        {error ? (
          <div className="px-6 py-8 text-center text-sm text-danger">{error}</div>
        ) : loading ? (
          <TableSkeleton rows={7} />
        ) : !data || data.readings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-ink">
              {hasFilters ? 'No readings match your filters' : 'No readings logged yet'}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {hasFilters
                ? 'Try adjusting the date range, time slot, or search query.'
                : 'Log your first glucose reading to build your personal history.'}
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              {hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingReading(null);
                    setDialogOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log first reading
                </Button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-canvas/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-tertiary">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Time slot</th>
                    <th className="px-5 py-3">Value</th>
                    <th className="px-5 py-3">Notes</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.readings.map((item) => {
                    const meta = SLOT_META[item.timeSlot];
                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-canvas/50"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium text-ink tabular-nums">
                          {formatReadableDate(item.readingDate)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <span className="inline-flex items-center rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">
                            {meta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 tabular-nums">
                          <span className="text-[15px] font-semibold text-ink">
                            {item.valueMgDl}
                          </span>{' '}
                          <span className="text-xs text-ink-tertiary">mg/dL</span>
                        </td>
                        <td className="max-w-xs truncate px-5 py-3.5 text-xs text-ink-secondary">
                          {item.notes || <span className="text-ink-tertiary">—</span>}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="iconSm"
                              onClick={() => {
                                setEditingReading(item);
                                setDialogOpen(true);
                              }}
                              aria-label={`Edit ${meta.label} reading on ${item.readingDate}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="iconSm"
                              onClick={() => setDeletingTarget(item)}
                              aria-label={`Delete ${meta.label} reading on ${item.readingDate}`}
                              className="hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <ul className="divide-y divide-border md:hidden">
              {data.readings.map((item) => {
                const meta = SLOT_META[item.timeSlot];
                return (
                  <li key={item.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-ink-secondary tabular-nums">
                          {formatReadableDate(item.readingDate)}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="text-xl font-semibold text-ink tabular-nums">
                            {item.valueMgDl}
                            <span className="ml-1 text-xs font-normal text-ink-tertiary">
                              mg/dL
                            </span>
                          </span>
                          <span className="inline-flex items-center rounded-full bg-sage-soft px-2 py-0.5 text-[11px] font-medium text-sage">
                            {meta.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => {
                            setEditingReading(item);
                            setDialogOpen(true);
                          }}
                          aria-label={`Edit ${meta.label} reading`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="iconSm"
                          onClick={() => setDeletingTarget(item)}
                          aria-label={`Delete ${meta.label} reading`}
                          className="hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    {item.notes && (
                      <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                        {item.notes}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Pagination */}
            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-ink-secondary">
                <span className="tabular-nums">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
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
