import { cn } from '@/lib/utils';

export function LabFallback({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none flex items-center justify-center bg-gradient-to-b from-[#092D32] via-[#0B353B] to-[#061F23]',
        className,
      )}
    >
      <svg viewBox="0 0 800 500" className="h-full w-full max-w-4xl opacity-65" fill="none">
        <defs>
          <radialGradient id="labHalo" cx="50%" cy="46%" r="44%">
            <stop offset="0%" stopColor="#69C6A9" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#092D32" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="400" cy="240" rx="320" ry="200" fill="url(#labHalo)" />
        <ellipse cx="400" cy="340" rx="220" ry="42" stroke="#69C6A9" strokeOpacity="0.3" strokeWidth="1.5" />
        <ellipse cx="400" cy="340" rx="150" ry="26" stroke="#D39A6A" strokeOpacity="0.35" strokeWidth="1" />
        <path
          d="M170 300 Q400 410 630 300"
          stroke="#69C6A9"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        <rect x="352" y="128" width="96" height="148" rx="24" fill="#F7F4ED" fillOpacity="0.9" />
        <rect x="368" y="146" width="64" height="66" rx="12" fill="#182627" />
        <path
          d="M400 158 C400 158 390 169.5 390 176 C390 181.5 394.5 186 400 186 C405.5 186 410 181.5 410 176 C410 169.5 400 158 400 158 Z"
          fill="#69C6A9"
        />
        <circle cx="400" cy="242" r="10" fill="#2D6A5F" />
        {[240, 345, 455, 560].map((cx, i) => (
          <circle
            key={cx}
            cx={cx}
            cy={i === 1 || i === 2 ? 344 : 322}
            r="9"
            fill={i < 2 ? '#69C6A9' : '#092D32'}
            stroke="#69C6A9"
            strokeWidth="2"
          />
        ))}
      </svg>
    </div>
  );
}
