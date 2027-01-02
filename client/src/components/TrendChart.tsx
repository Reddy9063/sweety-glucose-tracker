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
    <div className="rounded-xl border border-lab-border-strong bg-lab-deep/95 px-3.5 py-2.5 text-xs text-ivory shadow-xl backdrop-blur-md">
      <p className="font-semibold text-ivory">{formatShortDate(point.date)}</p>
      <div className="mt-1.5 space-y-0.5 tabular-nums">
        <p className="text-ivory-muted">
          Average: <span className="font-semibold text-jade">{point.average.toFixed(1)} mg/dl</span>
        </p>
        <p className="text-ivory-muted">
          Range: <span className="font-medium text-ivory">{point.lowest}–{point.highest} mg/dl</span>
        </p>
        <p className="text-ivory-subtle">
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
    <div className="rounded-xl border border-lab-border-strong bg-lab-deep/95 px-3.5 py-2 text-xs text-ivory shadow-xl backdrop-blur-md">
      <p className="font-semibold text-ivory">{item.label}</p>
      <p className="mt-0.5 font-semibold text-jade tabular-nums">{item.value} mg/dl</p>
    </div>
  );
}

export function TrendChart({ report }: TrendChartProps) {
  if (report.metrics.count === 0) {
    return (
      <div className="flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-lab-border bg-white/[0.02] px-6 text-center">
        <p className="text-sm font-medium text-ivory-muted">No readings in this period</p>
        <p className="mt-1 text-xs text-ivory-subtle">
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
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(247,244,237,0.08)" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#C2D4D2', fontSize: 12 }}
              axisLine={{ stroke: 'rgba(247,244,237,0.14)' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, (max: number) => Math.max(180, Math.ceil((max + 20) / 20) * 20)]}
              tick={{ fill: '#92B0AC', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<SlotTooltip />} cursor={{ fill: 'rgba(105,198,169,0.08)' }} />
            <Bar
              dataKey="value"
              fill="#69C6A9"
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
            <linearGradient id="sweetyJadeObsFill" x1="0" y1="0" x2="0" y2="1">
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
              (min: number) => Math.max(40, Math.floor((min - 15) / 10) * 10),
              (max: number) => Math.min(600, Math.ceil((max + 15) / 10) * 10),
            ]}
            tick={{ fill: '#92B0AC', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<RangeTooltip />} />
          <Area
            type="monotone"
            dataKey="average"
            stroke="#69C6A9"
            strokeWidth={2.2}
            fill="url(#sweetyJadeObsFill)"
            connectNulls
            dot={{ r: 2.5, fill: '#D39A6A', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: '#69C6A9', stroke: '#061F23', strokeWidth: 2 }}
            name="Daily average (mg/dl)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
