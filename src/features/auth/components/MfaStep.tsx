import { LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RecoveryCodes } from '@/features/two-factor/components/RecoveryCodes';
import { SetupSteps } from '@/features/two-factor/components/SetupSteps';
import type { EnrollmentSecret } from '@/features/two-factor/types';
import { useAuth } from '@/hooks/useAuth';
import { apiErrorMessage } from '@/lib/apiError';
import type { AuthSession } from '@/types/auth';

const fieldClass = 'h-12 rounded-xl border-white/10 bg-black/45 text-center text-lg tracking-[0.3em] text-white placeholder:text-white/30';

/**
 * The second sign-in step. Two shapes: an enrolled administrator types a code (or a recovery code); an unenrolled Super Admin, when the platform
 * requires 2FA, sets it up right here, and sees their recovery codes before the session is opened.
 */
export function MfaStep({ method, mfaToken, onDone, onBack }: { method: 'totp' | 'enroll'; mfaToken: string; onDone: () => void; onBack: () => void }) {
  return method === 'enroll' ? <EnrollAtLogin mfaToken={mfaToken} onDone={onDone} onBack={onBack} /> : <CodeStep mfaToken={mfaToken} onDone={onDone} onBack={onBack} />;
}

function CodeStep({ mfaToken, onDone, onBack }: { mfaToken: string; onDone: () => void; onBack: () => void }) {
  const { loginMfa } = useAuth();
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = value.replace(/\s+/g, '');
  const valid = useRecovery ? trimmed.length >= 8 : /^\d{6}$/.test(trimmed);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await loginMfa(useRecovery ? { mfaToken, recoveryCode: value.trim() } : { mfaToken, code: trimmed });
      onDone();
    } catch (failure) {
      setError(apiErrorMessage(failure, "That code didn't work."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <Label htmlFor="mfa-code" className="text-[13px] font-semibold text-white">
          {useRecovery ? 'Recovery code' : 'Authenticator code'}
        </Label>
        <Input
          id="mfa-code"
          autoFocus
          autoComplete="one-time-code"
          inputMode={useRecovery ? 'text' : 'numeric'}
          placeholder={useRecovery ? 'ABCDEF-GHJKLM' : '123456'}
          maxLength={useRecovery ? 16 : 7}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={busy}
          className={fieldClass}
          aria-invalid={error ? true : undefined}
        />
        <p className="text-xs text-white/60">
          {useRecovery ? 'Each recovery code works once.' : 'Open your authenticator app and enter the six-digit code.'}
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!valid || busy} className="h-12 w-full rounded-xl text-[15px] font-semibold">
        {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
        Verify and sign in
      </Button>
      <div className="flex justify-between text-sm">
        <button
          type="button"
          className="text-glow underline-offset-4 hover:underline"
          onClick={() => {
            setUseRecovery((current) => !current);
            setValue('');
            setError(null);
          }}
        >
          {useRecovery ? 'Use my authenticator app' : 'Use a recovery code'}
        </button>
        <button type="button" className="text-white/70 underline-offset-4 hover:underline" onClick={onBack}>
          Back
        </button>
      </div>
    </form>
  );
}

function EnrollAtLogin({ mfaToken, onDone, onBack }: { mfaToken: string; onDone: () => void; onBack: () => void }) {
  const { mfaSetupStart, mfaSetupConfirm, completeSession } = useAuth();
  const [enrollment, setEnrollment] = useState<EnrollmentSecret | null>(null);
  const [finished, setFinished] = useState<{ session: AuthSession; recoveryCodes: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    mfaSetupStart(mfaToken)
      .then((value) => live && setEnrollment(value))
      .catch((failure) => live && setError(apiErrorMessage(failure, 'Could not start two-factor setup. Go back and sign in again.')));
    return () => {
      live = false;
    };
    // The secret is issued once per mount: re-running would replace the one already on the person's phone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mfaToken]);

  if (finished) {
    return <RecoveryCodes codes={finished.recoveryCodes} onSaved={() => { completeSession(finished.session); onDone(); }} savedLabel="I have saved these codes — sign me in" />;
  }

  return (
    <div className="space-y-4 text-white">
      <p className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white/85">
        Your organization requires two-factor authentication for Super Admins. Set it up now to finish signing in.
      </p>
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
          {error}
        </p>
      )}
      {enrollment ? (
        <SetupSteps
          dark
          enrollment={enrollment}
          onConfirm={async (code) => {
            setFinished(await mfaSetupConfirm(mfaToken, code));
          }}
        />
      ) : (
        !error && <LoaderCircle className="mx-auto size-5 animate-spin" aria-label="Preparing setup" />
      )}
      <button type="button" className="text-sm text-white/70 underline-offset-4 hover:underline" onClick={onBack}>
        Back
      </button>
    </div>
  );
}
