import * as Label from '@radix-ui/react-label';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { StaticMeterFallback } from '@/components/three/StaticMeterFallback';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

const HeroMeterScene = lazy(() => import('@/components/three/HeroMeterScene'));

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Could not create your account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-lab text-ivory lg:grid-cols-[1.08fr_1fr]">
      {/* Desktop brand panel with lazy 3D glucose meter */}
      <div className="hidden flex-col justify-between border-r border-lab-border bg-gradient-to-b from-[#092D32] to-[#061F23] p-10 lg:flex xl:p-12">
        <BrandLogo size="lg" tone="light" showTagline />

        <div className="my-auto flex flex-col items-start gap-6 py-4">
          <div className="relative flex h-[320px] w-full max-w-[460px] items-center justify-center self-center rounded-3xl border border-lab-border bg-gradient-to-b from-[#0F3E44]/70 to-[#061F23]/60 shadow-[inset_0_1px_0_rgba(247,244,237,0.08)]">
            <Suspense fallback={<StaticMeterFallback className="h-[260px] w-[260px]" />}>
              <HeroMeterScene className="h-[320px] w-full" />
            </Suspense>
          </div>
          <div className="max-w-md space-y-2.5">
            <h2 className="text-[30px] font-semibold leading-[1.18] tracking-[-0.03em] text-ivory">
              Your private space for consistent daily logs.
            </h2>
            <p className="text-sm leading-relaxed text-ivory-muted">
              Every reading stays isolated to your account with structured slots and instant
              monthly summaries.
            </p>
          </div>
        </div>

        <p className="text-xs text-ivory-subtle">
          For personal record-keeping only. Not intended as medical advice or diagnosis.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center bg-lab px-5 py-10 sm:px-8">
        <div className="mb-8 lg:hidden">
          <BrandLogo size="lg" tone="light" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full max-w-[420px] rounded-2xl border border-border bg-surface p-7 text-ink shadow-[0_24px_60px_rgba(4,18,20,0.45)] sm:p-8"
        >
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">Create your account</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Start logging your daily glucose readings privately.
        </p>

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
            <Label.Root htmlFor="reg-name" className="block text-xs font-medium text-ink">
              Full name
            </Label.Root>
            <Input
              id="reg-name"
              type="text"
              autoComplete="name"
              placeholder="Maya Patel"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label.Root htmlFor="reg-email" className="block text-xs font-medium text-ink">
              Email address
            </Label.Root>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label.Root htmlFor="reg-password" className="block text-xs font-medium text-ink">
              Password
            </Label.Root>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-sage hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
      </div>
    </div>
  );
}
