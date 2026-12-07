import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiErrorMessage } from '@/lib/apiError';
import type { EnrollmentSecret } from '../types';
import { QrCode } from './QrCode';

/** Group a base32 secret in fours so it can be read out and typed. */
const grouped = (secret: string) => secret.replace(/(.{4})/g, '$1 ').trim();

/**
 * Scan the code (or type the key), then prove it works with one code from the app. Used both from the Two-factor page and at sign-in when the platform
 * requires it. Nothing is turned on until `onConfirm` succeeds.
 */
export function SetupSteps({ enrollment, onConfirm, dark = false }: { enrollment: EnrollmentSecret; onConfirm: (code: string) => Promise<void>; dark?: boolean }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^\d{6}$/.test(code.replace(/\s+/g, ''));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(code.replace(/\s+/g, ''));
    } catch (failure) {
      setError(apiErrorMessage(failure, "That code didn't work. Check the time on your phone and try the newest code."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).</li>
        <li>Scan this code, or choose “enter a setup key” and type the key below it.</li>
        <li>Type the six-digit code the app shows now.</li>
      </ol>
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <QrCode value={enrollment.otpauthUri} label="Setup QR code for your authenticator app" />
        <div className="min-w-0 space-y-1 text-sm">
          <p className="text-xs text-muted-foreground">Setup key (if you cannot scan)</p>
          <p className="break-all rounded-lg border bg-muted/40 px-3 py-2 font-mono text-sm tracking-wider" data-testid="setup-key">
            {grouped(enrollment.secret)}
          </p>
          <p className="text-xs text-muted-foreground">Keep this key private. Anyone who has it can make your codes.</p>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-code" className={dark ? 'text-white' : undefined}>
          Code from the app
        </Label>
        <Input id="setup-code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={7} value={code} onChange={(event) => setCode(event.target.value)} aria-invalid={error ? true : undefined} />
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" disabled={!valid || busy}>
        {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
        Turn on two-factor authentication
      </Button>
    </form>
  );
}
