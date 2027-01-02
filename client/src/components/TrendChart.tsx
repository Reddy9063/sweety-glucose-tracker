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
import { formatShortDate } from '@/lib/date';
import type { ReportResponse } from '@/types';

interface TrendChartProps {
  report: ReportResponse;
}

interface RangeTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      date: string;
      average: number | null;
      lowest: number | null;
      highest: number | null;
      count: number;
    };
  }>;
}

function RangeTooltip({ active, payload }: RangeTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0]!.payload;
  if (point.average === null) return null;

  return (
    <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs shadow-[0_8px_24px_rgba(30,36,33,0.1)]">
      <p className="font-semibold text-ink">{formatShortDate(point.date)}</p>
      <div className="mt-1.5 space-y-0.5 tabular-nums">
        <p className="text-ink-secondary">
          Average: <span className="font-semibold text-sage">{point.average} mg/dl</span>
        </p>
        <p className="text-ink-secondary">
          Range: <span className="font-medium text-ink">{point.lowest}–{point.highest} mg/dl</span>
        </p>
        <p className="text-ink-tertiary">
          {point.count} {point.count === 1 ? 'reading' : 'readings'}
        </p>
      </div>
    </div>
  );
}

interface SlotTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      label: string;
      value: number | null;
    };
  }>;
}

function SlotTooltip({ active, payload }: SlotTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0]!.payload;
  if (item.value === null) return null;

  return (
    <div className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs shadow-[0_8px_24px_rgba(30,36,33,0.1)]">
      <p className="font-semibold text-ink">{item.label}</p>
      <p className="mt-0.5 text-sage font-semibold tabular-nums">{item.value} mg/dl</p>
    </div>
  );
}

export function TrendChart({ report }: TrendChartProps) {
  if (report.metrics.count === 0) {
    return (
      <div className="flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 px-6 text-center">
        <p className="text-sm font-medium text-ink-secondary">No readings in this period</p>
        <p className="mt-1 text-xs text-ink-tertiary">
          Log readings for this date range to view the trend chart.
        </p>
      </div>
    );
  }

  if (report.type === 'daily') {
    const slotData = report.slotBreakdown.map((slot) => ({
      label: slot.label,
      value: slot.average,
    }));

    return (
      <div
        className="h-[268px] w-full"
        role="img"
        aria-label={`Glucose readings by time slot for ${report.startDate}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={slotData} margin={{ top: 12, right: 12, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E3DA" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#535F5A', fontSize: 12 }}
              axisLine={{ stroke: '#E3DED5' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, (max: number) => Math.max(180, Math.ceil((max + 20) / 20) * 20)]}
              tick={{ fill: '#6B7570', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              unit=""
            />
            <Tooltip content={<SlotTooltip />} cursor={{ fill: '#F1EEE8', opacity: 0.7 }} />
            <Bar
              dataKey="value"
              fill="#2D6A5F"
              radius={[8, 8, 2, 2]}
              maxBarSize={56}
              name="Reading (mg/dl)"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  const areaData = report.trend.map((pt) => ({
    ...pt,
    axisLabel: formatShortDate(pt.date),
  }));

  return (
    <div
      className="h-[280px] w-full"
      role="img"
      aria-label={`Daily average glucose trend from ${report.startDate} to ${report.endDate}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={areaData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
          <defs>
            <linearGradient id="sweetySageFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2D6A5F" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#2D6A5F" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E3DA" />
          <XAxis
            dataKey="axisLabel"
            minTickGap={28}
            tick={{ fill: '#6B7570', fontSize: 11 }}
            axisLine={{ stroke: '#E3DED5' }}
            tickLine={false}
          />
          <YAxis
            domain={[(min: number) => Math.max(40, Math.floor((min - 15) / 10) * 10), (max: number) => Math.ceil((max + 15) / 10) * 10]}
            tick={{ fill: '#6B7570', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<RangeTooltip />} />
          <Area
            type="monotone"
            dataKey="average"
            stroke="#2D6A5F"
            strokeWidth={2}
            fill="url(#sweetySageFill)"
            connectNulls
            dot={{ r: 2.5, fill: '#2D6A5F', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#2D6A5F', stroke: '#FFFFFF', strokeWidth: 2 }}
            name="Daily average (mg/dl)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
