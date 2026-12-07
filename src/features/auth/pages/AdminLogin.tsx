import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MfaStep } from '@/features/auth/components/MfaStep';
import { PasswordInput } from '@/features/auth/components/PasswordInput';
import { AdminLoginShell } from '@/features/auth/components/AdminLoginShell';
import { ArrowRight, LoaderCircle, Lock, Mail } from 'lucide-react';
import { TurnstileWidget, type TurnstileHandle } from '@/features/auth/components/TurnstileWidget';
import { loginSchema, type LoginFormValues } from '@/features/auth/authTypes';
import { useAuth } from '@/hooks/useAuth';
import { ROUTES } from '@/lib/constants';
import { getRememberPreference, getRememberedEmail, setRememberPreference, setRememberedEmail } from '@/store/sessionStorage';

/** The look of the two fields: dark glass, a red ring on focus. */
const fieldClass =
  'h-12 rounded-xl border-white/10 bg-black/45 pl-10 text-[15px] text-white shadow-none placeholder:text-white/35 hover:border-white/25 focus-visible:border-primary/70 focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-0';

export default function AdminLogin() {
  const { login, isLoggingIn, loginError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: getRememberedEmail(), password: '' } });
  const [remember, setRemember] = useState(getRememberPreference);

  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef<TurnstileHandle>(null);

  // A Turnstile token works once, so a failed attempt needs a fresh check.
  useEffect(() => {
    if (loginError) turnstileRef.current?.reset();
  }, [loginError]);

  // Set once the password is right and a second step is owed; no session exists until it is done.
  const [challenge, setChallenge] = useState<{ method: 'totp' | 'enroll'; mfaToken: string } | null>(null);
  const [rememberedEmail, setRemembered] = useState<string | null>(null);

  const redirectTo = (location.state as { from?: string } | null)?.from ?? ROUTES.dashboard;

  async function onSubmit(values: LoginFormValues) {
    // Decided before the session is written, so it lands in the right place (see `sessionStateStorage`).
    setRememberPreference(remember);
    try {
      const outcome = await login({ ...values, turnstileToken });
      setRememberedEmail(remember ? values.email : null);
      if (outcome.kind === 'challenge') {
        setRemembered(values.email);
        setChallenge({ method: outcome.method, mfaToken: outcome.mfaToken });
        return;
      }
      navigate(redirectTo, { replace: true });
    } catch {
      // Surfaced below via `loginError` — swallow here so react-hook-form doesn't also log an unhandled rejection.
    }
  }

  if (challenge) {
    return (
      <AdminLoginShell
        title={challenge.method === 'enroll' ? 'Set up two-factor' : 'Two-factor authentication'}
        subtitle={rememberedEmail ? `Signing in as ${rememberedEmail}` : 'One more step to finish signing in.'}
      >
        <MfaStep
          method={challenge.method}
          mfaToken={challenge.mfaToken}
          onDone={() => navigate(redirectTo, { replace: true })}
          onBack={() => {
            setChallenge(null);
            turnstileRef.current?.reset();
          }}
        />
      </AdminLoginShell>
    );
  }

  return (
    <AdminLoginShell
      title="Sign in"
      subtitle="Internal control center — authorized administrators only."
      footer={
        <p>
          Forgot your password?{' '}
          <Link to={ROUTES.forgotPassword} className="font-semibold text-glow underline-offset-4 transition-colors hover:text-glow/80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/50">
            Reset it
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-[13px] font-semibold text-white">
            Email
          </Label>
          <div className="group relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/55 transition-colors group-focus-within:text-glow" aria-hidden />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@ormitech.com"
              disabled={isLoggingIn}
              className={fieldClass}
              aria-invalid={errors.email ? true : undefined}
              {...register('email')}
            />
          </div>
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="text-[13px] font-semibold text-white">
            Password
          </Label>
          <div className="group relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/55 transition-colors group-focus-within:text-glow" aria-hidden />
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="••••••••"
              disabled={isLoggingIn}
              className={`${fieldClass} pr-11`}
              aria-invalid={errors.password ? true : undefined}
              {...register('password')}
            />
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-white/85 transition-colors hover:text-white">
          <input
            type="checkbox"
            checked={remember}
            disabled={isLoggingIn}
            onChange={(event) => setRemember(event.target.checked)}
            className="size-[1.05rem] cursor-pointer rounded border-white/30 accent-primary transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          />
          Remember me on this device
        </label>

        <TurnstileWidget ref={turnstileRef} onToken={setTurnstileToken} />

        {loginError && (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
            Couldn't sign in. Check your credentials, or the OrmiTech API may be unreachable.
          </p>
        )}

        <Button
          type="submit"
          disabled={isLoggingIn || !turnstileToken}
          className="group h-12 w-full rounded-xl border-0 bg-gradient-to-r from-primary to-primary/80 text-[15px] font-semibold text-white shadow-[0_10px_30px_-8px_color-mix(in_srgb,var(--primary)_70%,transparent)] transition-all duration-200 hover:-translate-y-0.5 hover:from-glow hover:to-primary hover:shadow-[0_16px_36px_-8px_color-mix(in_srgb,var(--primary)_85%,transparent)] active:translate-y-0 active:scale-[0.99] disabled:translate-y-0 disabled:opacity-60 disabled:shadow-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
          {isLoggingIn ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
            </>
          )}
        </Button>
      </form>
    </AdminLoginShell>
  );
}
