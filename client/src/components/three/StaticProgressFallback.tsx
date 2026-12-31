import { cn } from '@/lib/utils';

interface StaticProgressFallbackProps {
  completedSlots: boolean[];
  className?: string;
}

/**
 * Clean static 4-node progress dial fallback matching ProgressOrbScene.
 */
export function StaticProgressFallback({
  completedSlots,
  className,
}: StaticProgressFallbackProps) {
  const angles = [-135, -45, 45, 135];
  const r = 34;

  return (
    <div
      className={cn('flex items-center justify-center select-none', className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" fill="none">
        <circle cx="50" cy="50" r="34" stroke="#E3DED5" strokeWidth="2.5" />
        <path
          d="M50 32C50 32 38 45.5 38 53C38 59.63 43.37 65 50 65C56.63 65 62 59.63 62 53C62 45.5 50 32 50 32Z"
          fill="#2D6A5F"
        />
        <path
          d="M44.5 53.5C44.5 56.5 46.9 59 50 59"
          stroke="#E8F1EE"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {angles.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const cx = 50 + Math.cos(rad) * r;
          const cy = 50 + Math.sin(rad) * r;
          const filled = completedSlots[idx];
          return (
            <circle
              key={deg}
              cx={cx}
              cy={cy}
              r={filled ? 6.5 : 5}
              fill={filled ? '#2D6A5F' : '#F1EEE8'}
              stroke={filled ? '#FFFFFF' : '#CFC8BC'}
              strokeWidth="2"
            />
          );
        })}
      </svg>
    </div>
  );
}
