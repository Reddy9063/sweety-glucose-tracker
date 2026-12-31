import { cn } from '@/lib/utils';

interface StaticMeterFallbackProps {
  className?: string;
}

/**
 * Refined static vector illustration matching the procedural 3D glucose meter.
 * Shown during lazy-load, when WebGL is unavailable, or on error fallback.
 */
export function StaticMeterFallback({ className }: StaticMeterFallbackProps) {
  return (
    <div
      className={cn('flex items-center justify-center select-none', className)}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 280 280"
        className="h-full w-full max-w-[260px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft studio ground shadow */}
        <ellipse cx="140" cy="248" rx="68" ry="10" fill="#1E2421" fillOpacity="0.08" />

        {/* Meter body */}
        <g transform="rotate(-6 140 132)">
          <rect
            x="92"
            y="42"
            width="96"
            height="148"
            rx="24"
            fill="#F9F7F2"
            stroke="#DFD9CE"
            strokeWidth="2"
          />
          {/* Subtle side edge depth */}
          <rect
            x="182"
            y="84"
            width="8"
            height="28"
            rx="4"
            fill="#4B8277"
          />
          {/* Recessed dark screen */}
          <rect x="108" y="60" width="64" height="66" rx="12" fill="#1F2926" />
          {/* Screen abstract droplet + calm wave motif (no text/diagnosis) */}
          <path
            d="M140 73C140 73 130 84.5 130 91C130 96.52 134.48 101 140 101C145.52 101 150 96.52 150 91C150 84.5 140 73 140 73Z"
            fill="#4B9A8C"
          />
          <path
            d="M119 112C125 107 132 107 140 112C148 117 155 117 161 112"
            stroke="#92C7BD"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Center tactile pill button */}
          <circle cx="140" cy="156" r="14" fill="#ECE8DF" stroke="#D8D2C6" strokeWidth="1.5" />
          <circle cx="140" cy="156" r="6" fill="#2D6A5F" />

          {/* Bottom port slot */}
          <rect x="121" y="186" width="38" height="6" rx="2" fill="#27312E" />

          {/* Test strip */}
          <rect
            x="126"
            y="188"
            width="28"
            height="48"
            rx="4"
            fill="#FAF8F4"
            stroke="#D6D0C4"
            strokeWidth="1.5"
          />
          <rect x="131" y="191" width="3" height="14" rx="1" fill="#C9A86A" />
          <rect x="138.5" y="191" width="3" height="14" rx="1" fill="#C9A86A" />
          <rect x="146" y="191" width="3" height="14" rx="1" fill="#C9A86A" />
          <rect x="126" y="220" width="28" height="16" rx="3" fill="#2D6A5F" />
        </g>

        {/* Stylized floating teal droplet */}
        <g transform="translate(178 190)">
          <path
            d="M18 2C18 2 4 17.5 4 27C4 34.73 10.27 41 18 41C25.73 41 32 34.73 32 27C32 17.5 18 2 18 2Z"
            fill="#2D6A5F"
          />
          <path
            d="M11.5 27.5C11.5 31 14.3 33.8 18 33.8"
            stroke="#E8F1EE"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeOpacity="0.8"
          />
        </g>
      </svg>
    </div>
  );
}
