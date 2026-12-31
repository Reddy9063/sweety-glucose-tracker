import { motion } from 'framer-motion';
import { BarChart3, BookOpenText, LayoutGrid, List, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { BrandLogo } from './BrandLogo';
import { Button } from './ui/Button';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/readings', label: 'Readings', icon: List, end: false },
  { to: '/reports', label: 'Reports', icon: BarChart3, end: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const initials = (user?.name ?? 'S')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop compact sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[236px] lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="flex h-[72px] items-center px-5">
          <BrandLogo showTagline />
        </div>

        <nav aria-label="Primary navigation" className="mt-3 flex-1 space-y-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active ? 'text-sage' : 'text-ink-secondary hover:bg-surface-muted hover:text-ink',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-sage-soft border border-sage-border/60"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="px-3 pb-3">
          <a
            href="/api/docs"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-tertiary transition-colors hover:bg-surface-muted hover:text-ink-secondary"
          >
            <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>API Docs (Swagger)</span>
          </a>
        </div>

        <div className="border-t border-border p-3.5">
          <div className="flex items-center gap-3 rounded-xl px-1.5 py-1">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-ink-secondary"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-[11px] text-ink-tertiary">{user?.email}</p>
            </div>
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile top header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-sm lg:hidden">
        <BrandLogo size="sm" />
        <div className="flex items-center gap-2">
          <span className="hidden text-xs font-medium text-ink-secondary sm:inline">
            {user?.name}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void logout()}
            aria-label="Sign out"
            className="h-9 px-2.5"
          >
            <LogOut className="h-4 w-4" />
            <span className="text-xs">Sign out</span>
          </Button>
        </div>
      </header>

      {/* Main content area */}
      <div className="flex min-h-screen flex-col lg:pl-[236px]">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-10">
          {children}
        </main>

        <footer className="mx-auto hidden w-full max-w-5xl px-10 pb-8 lg:block">
          <p className="border-t border-border pt-4 text-[11px] leading-relaxed text-ink-tertiary">
            Sweety tracks personal blood glucose logs for record-keeping only and does not provide
            medical advice or diagnoses. Consult a qualified healthcare professional for clinical
            guidance.
          </p>
        </footer>
      </div>

      {/* Mobile bottom tab navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch border-t border-border bg-surface/95 backdrop-blur-sm lg:hidden"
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
                  isActive ? 'text-sage' : 'text-ink-tertiary hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-[2px] w-10 rounded-full bg-sage" />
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
