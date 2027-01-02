import { BarChart3, BookOpenText, LayoutGrid, List, LogOut, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface LabShellProps {
  children: ReactNode;
  onQuickLog?: () => void;
  fullBleed?: boolean;
}

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/readings', label: 'History', icon: List, end: false },
  { to: '/reports', label: 'Reports', icon: BarChart3, end: false },
];

export function LabShell({ children, onQuickLog, fullBleed = false }: LabShellProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  function handleLogClick() {
    if (onQuickLog) {
      onQuickLog();
    } else {
      navigate('/?action=log#moments');
    }
  }

  return (
    <div className="min-h-screen bg-lab text-ivory">
      {/* Compact persistent top header rail */}
      <header className="sticky top-0 z-40 h-16 border-b border-lab-border bg-lab-deep/80 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <NavLink to="/" aria-label="Sweety home" className="shrink-0 focus-visible:rounded-lg">
            <BrandLogo size="sm" tone="light" showTagline={false} />
          </NavLink>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-medium tracking-[0.01em] transition-colors',
                    active
                      ? 'bg-jade-soft text-jade border border-jade-border'
                      : 'text-ivory-muted hover:bg-white/5 hover:text-ivory border border-transparent',
                  )}
                >
                  {item.label}
                </NavLink>
              );
            })}
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="ml-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-ivory-subtle transition-colors hover:bg-white/5 hover:text-ivory"
            >
              <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
              API Docs
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleLogClick}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-jade px-3.5 text-xs font-semibold text-lab-deep transition-colors hover:bg-jade-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log reading</span>
            </button>

            <span className="hidden max-w-[140px] truncate text-xs text-ivory-subtle lg:inline">
              {user?.name}
            </span>

            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-lab-border px-2.5 text-xs font-medium text-ivory-muted transition-colors hover:border-lab-border-strong hover:bg-white/5 hover:text-ivory"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main page content */}
      <main
        className={cn(
          fullBleed
            ? 'relative w-full'
            : 'relative mx-auto w-full max-w-6xl px-4 py-8 pb-24 sm:px-6 lg:px-8 lg:py-10',
        )}
      >
        {children}
      </main>

      {/* Mobile bottom tab navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-lab-border bg-lab-deep/92 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-jade' : 'text-ivory-subtle hover:text-ivory',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-[2px] w-10 rounded-full bg-jade" />
                  )}
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
