import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiErrorMessage } from '@/lib/apiError';
import { money } from '../form';
import { useReverseRefund } from '../hooks';
import type { RefundRow } from '../types';

/** Reverses a refund record that was entered in error. The record stays, marked reversed, and the amount becomes refundable again. Nothing is deleted. */
export function ReverseRefundDialog({ refund, onClose }: { refund: RefundRow | null; onClose: () => void }) {
  const reverse = useReverseRefund();
  const [reason, setReason] = useState('');

  useEffect(() => {
    setReason('');
    reverse.reset();
  }, [refund?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const valid = reason.trim().length >= 3 && reason.length <= 500;

  return (
    <Dialog open={refund !== null} onOpenChange={(open) => !open && !reverse.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reverse this refund record?</DialogTitle>
          <DialogDescription>
            {refund ? `${money(refund.amount, refund.currency)} for ${refund.organizationName}, reference ${refund.externalReference}. ` : ''}
            Use this only if the record was entered by mistake. The record is kept and marked reversed, and the amount can be refunded again. This does not move any money.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!refund || !valid) return;
            try {
              await reverse.mutateAsync({ id: refund.id, reason: reason.trim() });
              onClose();
            } catch {
              // Shown below.
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="reverse-reason">Why is it being reversed?</Label>
            <Input id="reverse-reason" autoFocus maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          {reverse.error != null && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{apiErrorMessage(reverse.error, 'The record could not be reversed.')}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={reverse.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={!valid || reverse.isPending}>
              {reverse.isPending ? 'Reversing…' : 'Reverse the record'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
