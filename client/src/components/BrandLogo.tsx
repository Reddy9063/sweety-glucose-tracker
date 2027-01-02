import { cn } from '@/lib/utils';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  tone?: 'dark' | 'light';
}

export function BrandLogo({
  className,
  size = 'md',
  showTagline = false,
  tone = 'dark',
}: BrandLogoProps) {
  const iconSize = size === 'sm' ? 24 : size === 'lg' ? 32 : 28;
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-[18px]';
  const isLight = tone === 'light';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-[10px] border',
          isLight
            ? 'bg-jade-soft border-jade-border'
            : 'bg-sage-soft border-sage-border/80',
        )}
        style={{ width: iconSize + 8, height: iconSize + 8 }}
        aria-hidden="true"
      >
        <svg
          width={iconSize - 6}
          height={iconSize - 6}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.6C12 2.6 5.2 10.1 5.2 14.9C5.2 18.65 8.24 21.7 12 21.7C15.76 21.7 18.8 18.65 18.8 14.9C18.8 10.1 12 2.6 12 2.6Z"
            fill={isLight ? '#69C6A9' : '#2D6A5F'}
          />
          <path
            d="M9.4 15.2C9.4 16.65 10.55 17.85 12 17.85"
            stroke={isLight ? '#092D32' : '#E8F1EE'}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-semibold tracking-[-0.03em]',
            textSize,
            isLight ? 'text-ivory' : 'text-ink',
          )}
        >
          Sweety
        </span>
        {showTagline && (
          <span
            className={cn(
              'mt-1 text-[11px] font-medium tracking-[0.02em]',
              isLight ? 'text-ivory-subtle' : 'text-ink-tertiary',
            )}
          >
            Living Glucose Lab
          </span>
        )}
      </span>
    </div>
  );
}
