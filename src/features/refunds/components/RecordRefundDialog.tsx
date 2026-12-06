import { useEffect, useState } from 'react';
import { toLocalInput } from '@/features/announcements/schedule';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiErrorMessage } from '@/lib/apiError';
import { blankForm, money, refundProblem, toInput, type RefundForm } from '../form';
import { useRecordRefund, useRefundablePayments } from '../hooks';
import type { RefundablePayment } from '../types';

/**
 * Writes down money that was already returned to a customer outside OrmiTech. It sends nothing. The amount cannot be more than what is still refundable
 * on the payment, the confirmation is required, and the API checks every rule again.
 */
export function RecordRefundDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const record = useRecordRefund();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [payment, setPayment] = useState<RefundablePayment | null>(null);
  const [form, setForm] = useState<RefundForm>(blankForm());
  const candidates = useRefundablePayments(debounced, open && payment === null);

  useEffect(() => {
    if (open) {
      setSearch('');
      setDebounced('');
      setPayment(null);
      setForm({ ...blankForm(), refundedAt: toLocalInput(new Date()) });
      record.reset();
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const set = <K extends keyof RefundForm>(key: K, value: RefundForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const problem = refundProblem(form, payment);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record a refund</DialogTitle>
          <DialogDescription>
            Use this after you have returned the money to the customer by other means (a bank transfer, a mobile wallet, cash). <strong>This does not send any money.</strong> It writes down that you did.
          </DialogDescription>
        </DialogHeader>

        {!payment ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="refund-search">Find the payment</Label>
              <Input id="refund-search" autoFocus placeholder="Workspace name, invoice number or payment reference" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            {candidates.isError ? (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{apiErrorMessage(candidates.error, 'The payments could not be loaded.')}</p>
            ) : candidates.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading payments…</p>
            ) : (candidates.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No payment with anything left to refund matches.</p>
            ) : (
              <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-md border border-border">
                {(candidates.data ?? []).map((item) => (
                  <li key={item.paymentId}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
                      onClick={() => {
                        setPayment(item);
                        set('amount', item.refundable);
                      }}
                    >
                      <span>
                        <span className="block font-medium">{item.organizationName}</span>
                        <span className="block text-xs text-muted-foreground">
                          {item.invoiceNumber ? `${item.invoiceNumber} · ` : ''}
                          {item.reference ?? 'No reference'}
                          {item.paidAt ? ` · paid ${new Date(item.paidAt).toLocaleDateString()}` : ''}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block">{money(item.refundable, item.currency)}</span>
                        <span className="block text-xs text-muted-foreground">of {money(item.amount, item.currency)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (problem) return;
              try {
                await record.mutateAsync(toInput(form, payment));
                onOpenChange(false);
              } catch {
                // Shown below.
              }
            }}
          >
            <div className="flex items-start justify-between gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm">
              <div>
                <p className="font-medium">{payment.organizationName}</p>
                <p className="text-xs text-muted-foreground">
                  {payment.invoiceNumber ? `${payment.invoiceNumber} · ` : ''}
                  {payment.reference ?? 'No reference'} · paid {money(payment.amount, payment.currency)}
                  {Number(payment.refunded) > 0 ? ` · ${money(payment.refunded, payment.currency)} already refunded` : ''}
                </p>
                <p className="mt-1 text-xs">Still refundable: <strong>{money(payment.refundable, payment.currency)}</strong></p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPayment(null)}>
                Change
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="refund-amount">Amount returned ({payment.currency})</Label>
                <div className="flex gap-2">
                  <Input id="refund-amount" inputMode="decimal" value={form.amount} onChange={(event) => set('amount', event.target.value)} />
                  <Button type="button" variant="outline" size="sm" onClick={() => set('amount', payment.refundable)}>
                    All
                  </Button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="refund-date">When it was returned</Label>
                <Input id="refund-date" type="datetime-local" value={form.refundedAt} onChange={(event) => set('refundedAt', event.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-reference">Transfer reference</Label>
              <Input id="refund-reference" maxLength={120} placeholder="A bank reference or wallet transaction id" value={form.externalReference} onChange={(event) => set('externalReference', event.target.value)} />
              <p className="text-xs text-muted-foreground">The same reference cannot be recorded twice for one payment.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-reason">Reason</Label>
              <Input id="refund-reason" maxLength={500} value={form.reason} onChange={(event) => set('reason', event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-notes">Internal notes (optional)</Label>
              <Textarea id="refund-notes" rows={2} maxLength={2000} value={form.notes} onChange={(event) => set('notes', event.target.value)} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={form.confirmed} onChange={(event) => set('confirmed', event.target.checked)} />
              <span>I have already returned this money to the customer outside OrmiTech. Recording it here sends nothing.</span>
            </label>

            {(problem && (form.reason || form.externalReference || form.confirmed)) || record.error != null ? (
              <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {record.error != null ? apiErrorMessage(record.error, 'The refund could not be recorded.') : problem}
              </p>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={record.isPending || problem !== null}>
                {record.isPending ? 'Recording…' : 'Record refund'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
