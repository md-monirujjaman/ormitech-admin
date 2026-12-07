import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiErrorMessage } from '@/lib/apiError';
import type { SecondFactorInput } from '../types';

/**
 * Proves it is the person and not just their open session: the password, and (when asked for) a current code or an unused recovery code. Used before
 * recovery codes are replaced and before two-factor is turned off.
 */
export function IdentityDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  needsFactor = true,
  destructive = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  needsFactor?: boolean;
  destructive?: boolean;
  onSubmit: (input: SecondFactorInput) => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [factor, setFactor] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = factor.replace(/\s+/g, '');
  const factorOk = !needsFactor || (useRecovery ? trimmed.length >= 8 : /^\d{6}$/.test(trimmed));
  const valid = password.length > 0 && factorOk;

  function close(next: boolean) {
    if (!next) {
      setPassword('');
      setFactor('');
      setError(null);
      setUseRecovery(false);
    }
    onOpenChange(next);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ currentPassword: password, ...(needsFactor ? (useRecovery ? { recoveryCode: factor.trim() } : { code: trimmed }) : {}) });
      close(false);
    } catch (failure) {
      setError(apiErrorMessage(failure, 'That did not work. Check your password and code.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="identity-password">Current password</Label>
            <Input id="identity-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>
          {needsFactor && (
            <div className="space-y-2">
              <Label htmlFor="identity-factor">{useRecovery ? 'Recovery code' : 'Authenticator code'}</Label>
              <Input
                id="identity-factor"
                autoComplete="one-time-code"
                inputMode={useRecovery ? 'text' : 'numeric'}
                placeholder={useRecovery ? 'ABCDEF-GHJKLM' : '123456'}
                maxLength={useRecovery ? 16 : 7}
                value={factor}
                onChange={(event) => setFactor(event.target.value)}
              />
              <button
                type="button"
                className="text-xs text-primary underline-offset-4 hover:underline"
                onClick={() => {
                  setUseRecovery((current) => !current);
                  setFactor('');
                }}
              >
                {useRecovery ? 'Use my authenticator app' : 'Use a recovery code instead'}
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={!valid || busy}>
              {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
