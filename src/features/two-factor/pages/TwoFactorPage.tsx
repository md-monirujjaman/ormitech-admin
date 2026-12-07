import { KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { IdentityDialog } from '../components/IdentityDialog';
import { PolicyCard } from '../components/PolicyCard';
import { RecoveryCodes } from '../components/RecoveryCodes';
import { SetupSteps } from '../components/SetupSteps';
import { useConfirmEnrollment, useDisableTwoFactor, useRegenerateCodes, useStartEnrollment, useTwoFactorStatus } from '../hooks';
import type { EnrollmentSecret } from '../types';

type View = { kind: 'idle' } | { kind: 'password' } | { kind: 'setup'; enrollment: EnrollmentSecret } | { kind: 'codes'; codes: string[] };

/**
 * Your own two-factor authentication: turn it on (scan, then prove it with a code), see how many recovery codes are left, replace them, or turn it off.
 * Super Admins also see the platform requirement. Secrets and recovery codes appear only at the moment they are made.
 */
export default function TwoFactorPage() {
  const status = useTwoFactorStatus();
  const start = useStartEnrollment();
  const confirm = useConfirmEnrollment();
  const regenerate = useRegenerateCodes();
  const disable = useDisableTwoFactor();
  const [view, setView] = useState<View>({ kind: 'idle' });
  const [dialog, setDialog] = useState<'regenerate' | 'disable' | null>(null);
  const [password, setPassword] = useState('');
  const [startError, setStartError] = useState<string | null>(null);
  const data = status.data;

  async function begin(event: React.FormEvent) {
    event.preventDefault();
    setStartError(null);
    try {
      const enrollment = await start.mutateAsync(password);
      setPassword('');
      setView({ kind: 'setup', enrollment });
    } catch (failure) {
      setStartError(apiErrorMessage(failure, 'Could not start setup.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Two-Factor Authentication"
        description="Protect your sign-in with a code from an authenticator app. Recovery codes get you in if you lose the app."
        showMockNotice={false}
      />

      {status.isError ? (
        <ErrorState title="Couldn't load your two-factor status" description={apiErrorMessage(status.error, 'The OrmiTech API refused the request.')} onRetry={() => status.refetch()} />
      ) : !data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {data.enabled ? <ShieldCheck className="size-5 text-success" aria-hidden /> : <ShieldOff className="size-5 text-muted-foreground" aria-hidden />}
              Your two-factor authentication
              <Badge variant={data.enabled ? 'default' : 'secondary'}>{data.enabled ? 'On' : 'Off'}</Badge>
            </CardTitle>
            <CardDescription>
              {data.enabled
                ? `Turned on ${data.enrolledAt ? new Date(data.enrolledAt).toLocaleDateString() : ''}. ${data.recoveryCodesRemaining} recovery codes left.`
                : data.required && data.appliesToYou
                  ? 'Your organization requires it for Super Admins. Set it up now so you are not locked out.'
                  : 'Not set up. Your sign-in uses your password only.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {view.kind === 'codes' && <RecoveryCodes codes={view.codes} onSaved={() => setView({ kind: 'idle' })} />}

            {view.kind === 'setup' && (
              <SetupSteps
                enrollment={view.enrollment}
                onConfirm={async (code) => {
                  const result = await confirm.mutateAsync(code);
                  setView({ kind: 'codes', codes: result.recoveryCodes });
                }}
              />
            )}

            {view.kind === 'password' && (
              <form onSubmit={begin} className="max-w-sm space-y-3">
                <label htmlFor="enroll-password" className="text-sm font-medium">
                  Confirm your password to begin
                </label>
                <input
                  id="enroll-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="flex h-10 w-full rounded-lg border bg-background px-3 text-sm"
                />
                {startError && (
                  <p role="alert" className="text-xs text-destructive">
                    {startError}
                  </p>
                )}
                <div className="flex gap-2">
                  <Button type="submit" disabled={!password || start.isPending}>
                    Continue
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setView({ kind: 'idle' })}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            {view.kind === 'idle' && (
              <div className="flex flex-wrap gap-2">
                {!data.enabled ? (
                  <Button onClick={() => setView({ kind: 'password' })}>
                    <KeyRound className="size-4" aria-hidden />
                    {data.setupPending ? 'Restart setup' : 'Set up two-factor'}
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" onClick={() => setDialog('regenerate')}>
                      Replace recovery codes
                    </Button>
                    {/* A required Super Admin cannot turn their own off: the API refuses it, so the button is not offered. */}
                    {!(data.required && data.appliesToYou) && (
                      <Button variant="outline" onClick={() => setDialog('disable')}>
                        Turn off
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {data?.appliesToYou && <PolicyCard />}

      <IdentityDialog
        open={dialog === 'regenerate'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Replace recovery codes"
        description="Your current recovery codes stop working. New ones are shown once."
        confirmLabel="Replace codes"
        onSubmit={async (input) => {
          const result = await regenerate.mutateAsync(input);
          setView({ kind: 'codes', codes: result.recoveryCodes });
        }}
      />
      <IdentityDialog
        open={dialog === 'disable'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Turn off two-factor?"
        description="Sign-in goes back to your password only, and your recovery codes are deleted."
        confirmLabel="Turn off"
        destructive
        onSubmit={async (input) => {
          await disable.mutateAsync(input);
        }}
      />
    </div>
  );
}
