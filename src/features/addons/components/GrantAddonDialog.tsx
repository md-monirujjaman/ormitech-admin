import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiErrorMessage } from '@/lib/apiError';
import { useGrantAddon } from '../hooks';
import { unitText } from '../labels';
import type { AddonKind } from '../types';

export interface GrantTarget {
  key: string;
  name: string;
  kind: AddonKind;
  targetKey: string;
  unitAmount: number | null;
}

/**
 * Gives one user an add-on: a feature is switched on, a limit grows by the quantity times its unit. The API refuses an add-on the plan already
 * includes, and its words are shown as they come.
 */
export function GrantAddonDialog({
  userId,
  userName,
  addon,
  initialReason = '',
  onClose,
  onGranted,
}: {
  userId: string;
  userName: string;
  addon: GrantTarget | null;
  initialReason?: string;
  onClose: () => void;
  onGranted: (addon: GrantTarget) => void;
}) {
  const grant = useGrantAddon();
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | undefined>();

  useEffect(() => {
    if (!addon) return;
    setQuantity('1');
    setReason(initialReason);
    setProblem(undefined);
    grant.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when a different add-on is opened
  }, [addon?.key, userId]);

  if (!addon) return null;
  const isLimit = addon.kind === 'limit';

  const submit = () => {
    const count = Number(quantity);
    if (isLimit && (!Number.isInteger(count) || count < 1)) return setProblem('Quantity must be a whole number, 1 or more.');
    setProblem(undefined);
    grant.mutate({ userId, key: addon.key, quantity: isLimit ? count : 1, reason: reason.trim() }, { onSuccess: () => onGranted(addon) });
  };

  return (
    <Dialog open onOpenChange={(open) => (open || grant.isPending ? undefined : onClose())}>
      <DialogContent className="max-w-md p-6">
        <DialogHeader>
          <DialogTitle>Add “{addon.name}” for {userName}</DialogTitle>
          <DialogDescription>
            {isLimit
              ? `Each unit gives ${unitText(addon.targetKey, addon.unitAmount)}. It is added on top of the plan, in every workspace this user owns.`
              : 'This feature is switched on, on top of the plan, in every workspace this user owns.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4 py-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {isLimit && (
            <div className="space-y-1.5">
              <Label htmlFor="addon-quantity">How many units</Label>
              <Input id="addon-quantity" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="w-32" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="addon-reason">Why (kept in the audit log)</Label>
            <Input id="addon-reason" value={reason} autoComplete="off" maxLength={500} onChange={(event) => setReason(event.target.value)} />
          </div>
          {(problem || grant.error) && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {problem ?? apiErrorMessage(grant.error, 'The add-on could not be added.')}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={grant.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={grant.isPending}>
              {grant.isPending ? 'Adding…' : 'Add add-on'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
