import type { ReactNode } from 'react';
import heroUrl from '@/assets/auth/admin-hero.webp';

/**
 * The administrator sign-in screen: a human hand and a robot hand almost touching above the form, on a dark ground.
 * Purely visual. The form, the checks and the sign-in itself are in AdminLogin.
 *
 * The `dark` class makes every control inside use the dark theme, whatever theme the panel itself is set to.
 */
export function AdminLoginShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="dark relative isolate flex min-h-svh flex-col items-center overflow-hidden bg-background px-4 pb-12 pt-24 text-white sm:pt-28 lg:pt-[7.25rem]">
      {/* The hands. Faded into the page at the bottom, and dimmed behind the form. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[340px] sm:h-[480px] lg:h-[min(44vw,700px)]">
        <img src={heroUrl} alt="" width={1600} height={700} className="login-fade h-full w-full object-cover object-[50%_0%]" decoding="async" fetchPriority="high" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
      </div>
      <div aria-hidden className="login-glow pointer-events-none absolute left-1/2 top-[38%] -z-10 h-[34rem] w-[min(90vw,46rem)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--primary)_18%,transparent),color-mix(in_srgb,var(--glow-2)_14%,transparent)_55%,transparent)] blur-2xl" />

      <header className="login-rise flex flex-col items-center text-center [animation-delay:60ms]">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        <p className="mt-1.5 max-w-xs text-xs text-white/60 sm:max-w-none sm:text-[13px]">{subtitle}</p>
      </header>

      <div className="login-rise relative mt-6 w-full max-w-[28rem] sm:mt-8 [animation-delay:160ms]">
        {/* A thin accent-coloured edge and a soft glow around the card. */}
        <div className="rounded-[1.75rem] bg-gradient-to-br from-primary via-glow/45 to-glow-2 p-[1.5px] shadow-[0_0_70px_-12px_color-mix(in_srgb,var(--primary)_50%,transparent),0_0_90px_-24px_color-mix(in_srgb,var(--glow-2)_60%,transparent)]">
          <div className="rounded-[calc(1.75rem-1.5px)] bg-card/90 p-6 backdrop-blur-xl sm:p-8">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-white/60">{footer}</div>}
      </div>
    </div>
  );
}
