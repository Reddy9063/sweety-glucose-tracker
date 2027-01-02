import * as Label from '@radix-ui/react-label';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Check } from 'lucide-react';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { StaticMeterFallback } from '@/components/three/StaticMeterFallback';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

const HeroMeterScene = lazy(() => import('@/components/three/HeroMeterScene'));

const DEMO_EMAIL = 'demo@sweety.example';
const DEMO_PASSWORD = 'DemoUser123!';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount() {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError('');
  }

  return (
    <div className="grid min-h-screen bg-lab text-ivory lg:grid-cols-[1.08fr_1fr]">
      {/* Seamless Living Glucose Lab hero panel */}
      <div className="hidden flex-col justify-between border-r border-lab-border bg-gradient-to-b from-[#092D32] to-[#061F23] p-10 lg:flex xl:p-12">
        <BrandLogo size="lg" tone="light" showTagline />

        <div className="my-auto flex flex-col items-start gap-6 py-4">
          <div className="relative flex h-[320px] w-full max-w-[460px] items-center justify-center self-center rounded-3xl border border-lab-border bg-gradient-to-b from-[#0F3E44]/70 to-[#061F23]/60 shadow-[inset_0_1px_0_rgba(247,244,237,0.08)]">
            <Suspense fallback={<StaticMeterFallback className="h-[260px] w-[260px]" />}>
              <HeroMeterScene className="h-[320px] w-full" />
            </Suspense>
          </div>

          <div className="max-w-md space-y-3">
            <h1 className="text-[32px] font-semibold leading-[1.14] tracking-[-0.035em] text-ivory xl:text-[38px]">
              Calm daily tracking in a living lab.
            </h1>
            <p className="text-[14px] leading-relaxed text-ivory-muted">
              Record four structured daily moments, follow your actual timeline across a continuous
              3D studio, and review clear summaries in one private place.
            </p>
            <ul className="space-y-2 pt-1 text-xs text-ivory-muted">
              {[
                'Four daily slots: Morning (fasting), After breakfast, After lunch, After dinner',
                'Daily, month-to-date, and previous calendar month reports',
                'Account-scoped storage with CSV export for personal records',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-jade-soft text-jade">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="text-xs text-ivory-subtle">
          For personal record-keeping only. Not intended as medical advice or diagnosis.
        </p>
      </div>

      {/* Crisp warm-ivory sign-in card */}
      <div className="flex flex-col items-center justify-center bg-lab px-5 py-8 sm:px-8">
        <div className="mb-4 flex flex-col items-center gap-2 lg:hidden">
          <BrandLogo size="lg" tone="light" />
          <div className="h-[172px] w-[200px]">
            <Suspense fallback={<StaticMeterFallback className="h-[172px] w-[172px]" />}>
              <HeroMeterScene compact className="h-[172px] w-[200px]" />
            </Suspense>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full max-w-[400px] rounded-2xl border border-border bg-surface p-7 text-ink shadow-[0_24px_60px_rgba(4,18,20,0.45)] sm:p-8"
        >
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink">Sign in to Sweety</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Enter your account credentials to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label.Root htmlFor="login-email" className="block text-xs font-medium text-ink">
                Email address
              </Label.Root>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label.Root htmlFor="login-password" className="block text-xs font-medium text-ink">
                Password
              </Label.Root>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <div className="mt-5 rounded-xl border border-border bg-canvas/80 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-tertiary">
                  Synthetic demo account
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-secondary">{DEMO_EMAIL}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={fillDemoAccount}>
                Use demo
              </Button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-ink-secondary">
            New to Sweety?{' '}
            <Link to="/register" className="font-semibold text-sage hover:underline">
              Create an account
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
