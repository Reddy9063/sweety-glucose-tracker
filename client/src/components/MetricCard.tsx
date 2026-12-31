import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  caption?: string;
  icon: LucideIcon;
  index?: number;
  className?: string;
}

export function MetricCard({
  label,
  value,
  unit,
  caption,
  icon: Icon,
  index = 0,
  className,
}: MetricCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: index * 0.04, ease: 'easeOut' }}
      className={cn(
        'rounded-2xl border border-border bg-surface p-4 sm:p-5 flex flex-col justify-between',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-[0.02em] text-ink-secondary">{label}</span>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted text-ink-secondary">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-[-0.03em] text-ink tabular-nums sm:text-[28px]">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-ink-tertiary">{unit}</span>}
      </div>
      {caption && <p className="mt-1.5 text-xs text-ink-tertiary">{caption}</p>}
    </motion.div>
  );
}
