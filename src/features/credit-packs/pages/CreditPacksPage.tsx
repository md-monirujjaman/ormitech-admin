import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { creditPacksApi, type CreditOrder, type CreditPack } from '../api';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
const TONE: Record<CreditOrder['status'], 'success' | 'outline' | 'destructive' | 'secondary'> = { paid: 'success', pending: 'secondary', cancelled: 'outline', expired: 'outline', failed: 'destructive', refunded: 'outline' };
const EMPTY = { name: '', credits: '', price: '', currency: 'BDT', badge: '', position: '0' };

/**
 * The credit packs clients can buy, and the orders for them. Confirming an order adds its credit to the workspace, once; every confirmation needs a note
 * (what was checked) and is audited. Packs and orders are read and changed through the API, which accepts super administrators only.
 */
const FAILURE_LABEL: Record<string, string> = {
  card_declined: 'Bank / card declined',
  online_transactions_off: 'Online transactions off on the card',
  insufficient_funds: 'Not enough balance',
  authentication_failed: 'OTP / PIN failed',
  expired: 'Timed out',
  cancelled_by_customer: 'Cancelled by the customer',
  limit_exceeded: 'Over the card / account limit',
  gateway_unavailable: 'Payment service problem',
  unknown: 'Reason not given by the gateway',
};

export default function CreditPacksPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const client = useQueryClient();
  const [status, setStatus] = useState('pending');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const packs = useQuery({ queryKey: ['credit-packs', 'packs'], queryFn: creditPacksApi.packs });
  const orders = useQuery({ queryKey: ['credit-packs', 'orders', status], queryFn: () => creditPacksApi.orders(status) });
  const refresh = () => client.invalidateQueries({ queryKey: ['credit-packs'] });
  const save = useMutation({
    mutationFn: (input: { id: string | null; body: Parameters<typeof creditPacksApi.createPack>[0] }) => (input.id ? creditPacksApi.savePack(input.id, input.body) : creditPacksApi.createPack(input.body)),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: creditPacksApi.removePack, onSuccess: refresh });
  const settle = useMutation({ mutationFn: (input: { id: string; note: string }) => creditPacksApi.settle(input.id, input.note), onSuccess: refresh });
  const refund = useMutation({ mutationFn: (input: { id: string; note: string }) => creditPacksApi.refund(input.id, input.note), onSuccess: refresh });
  const cancel = useMutation({ mutationFn: creditPacksApi.cancel, onSuccess: refresh });

  async function run(work: Promise<unknown>) {
    setError(null);
    try {
      await work;
    } catch (failure) {
      setError(apiErrorMessage(failure, 'That change could not be saved.'));
    }
  }

  const submit = () =>
    run(
      save
        .mutateAsync({
          id: editing,
          body: { name: form.name.trim(), credits: form.credits.trim(), price: form.price.trim(), currency: form.currency.trim().toUpperCase(), badge: form.badge.trim(), position: Number(form.position) || 0 },
        })
        .then(() => {
          setForm(EMPTY);
          setEditing(null);
        }),
    );

  const edit = (pack: CreditPack) => {
    setEditing(pack.id);
    setForm({ name: pack.name, credits: pack.credits.replace(/\.?0+$/, ''), price: pack.price, currency: pack.currency, badge: pack.badge ?? '', position: String(pack.position) });
  };

  const confirmOrder = (order: CreditOrder) => {
    // An add-on order holds no credit: confirming it turns the add-ons on.
    const what = Number(order.credits) > 0 ? `Add ${order.credits.replace(/\.?0+$/, '')} credits to ${order.workspace}?` : `Confirm ${order.packName} for ${order.workspace}, ${order.amount} ${order.currency}?`;
    const note = window.prompt(`${what} Write what you checked (for example the transaction ID):`, order.customerReference ?? '');
    if (note && note.trim().length >= 3) void run(settle.mutateAsync({ id: order.id, note: note.trim() }));
  };

  const refundOrder = (order: CreditOrder) => {
    const note = window.prompt(`Refund ${order.amount} ${order.currency} to ${order.workspace}? This takes back ${order.credits.replace(/\.?0+$/, '')} credits (it fails if they are spent). Do the money refund in the gateway panel first, then write its reference:`);
    if (note && note.trim().length >= 3) void run(refund.mutateAsync({ id: order.id, note: note.trim() }));
  };

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Credit packs & orders" description="The credit packs clients can buy, and their orders. Confirming an order adds its credit once." />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {canWrite && (
        <Card className="space-y-3 p-4">
          <h2 className="text-sm font-medium">{editing ? 'Edit pack' : 'New pack'}</h2>
          <div className="flex flex-wrap items-end gap-2">
            <input aria-label="Pack name" placeholder="Name" className={`${INPUT} w-40`} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <input aria-label="Credits" placeholder="Credits" className={`${INPUT} w-28`} value={form.credits} onChange={(event) => setForm({ ...form, credits: event.target.value })} />
            <input aria-label="Price" placeholder="Price" className={`${INPUT} w-28`} value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
            <input aria-label="Currency" className={`${INPUT} w-20`} value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })} />
            <input aria-label="Badge" placeholder="Badge (optional)" className={`${INPUT} w-36`} value={form.badge} onChange={(event) => setForm({ ...form, badge: event.target.value })} />
            <input aria-label="Position" placeholder="Order" className={`${INPUT} w-20`} value={form.position} onChange={(event) => setForm({ ...form, position: event.target.value })} />
            <Button size="sm" disabled={!form.name.trim() || !form.credits || !form.price || save.isPending} onClick={() => void submit()}>
              {editing ? 'Save pack' : 'Add pack'}
            </Button>
            {editing && (
              <Button size="sm" variant="outline" onClick={() => { setEditing(null); setForm(EMPTY); }}>
                Cancel
              </Button>
            )}
          </div>
        </Card>
      )}

      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-medium">Packs</h2>
        {packs.isError ? (
          <ErrorState title="Couldn't load packs" description={apiErrorMessage(packs.error, 'The OrmiTech API refused the request.')} onRetry={() => packs.refetch()} />
        ) : !packs.data ? (
          <Skeleton className="h-32 w-full" />
        ) : packs.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No packs yet. Clients see none until you add one.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pack</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Shown to clients</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {packs.data.map((pack) => (
                <TableRow key={pack.id}>
                  <TableCell>
                    {pack.name}
                    {pack.badge && <span className="ml-2 text-xs text-muted-foreground">{pack.badge}</span>}
                  </TableCell>
                  <TableCell>{pack.credits.replace(/\.?0+$/, '')}</TableCell>
                  <TableCell>
                    {pack.price} {pack.currency}
                  </TableCell>
                  <TableCell>{pack.active ? <Badge variant="success">Yes</Badge> : <Badge variant="outline">Hidden</Badge>}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    {canWrite && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => edit(pack)}>Edit</Button>
                        <Button size="sm" variant="outline" disabled={save.isPending} onClick={() => void run(save.mutateAsync({ id: pack.id, body: { name: pack.name, credits: pack.credits.replace(/\.?0+$/, ''), price: pack.price, currency: pack.currency, badge: pack.badge ?? '', position: pack.position, active: !pack.active } }))}>
                          {pack.active ? 'Hide' : 'Show'}
                        </Button>
                        <Button size="sm" variant="outline" disabled={remove.isPending} onClick={() => { if (window.confirm(`Remove "${pack.name}"? A pack that has orders is hidden instead.`)) void run(remove.mutateAsync(pack.id)); }}>
                          Remove
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Orders</h2>
          <select aria-label="Order status" className={INPUT} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="pending">Waiting for payment</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
            <option value="expired">Expired</option>
            <option value="all">All</option>
          </select>
        </div>
        {orders.isError ? (
          <ErrorState title="Couldn't load orders" description={apiErrorMessage(orders.error, 'The OrmiTech API refused the request.')} onRetry={() => orders.refetch()} />
        ) : !orders.data ? (
          <Skeleton className="h-32 w-full" />
        ) : orders.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No orders here.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workspace</TableHead>
                <TableHead>Pack</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method / transaction ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.data.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    {order.workspace}
                    <span className="block text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleString()}</span>
                  </TableCell>
                  <TableCell>
                    {order.packName}
                    {Number(order.credits) > 0 && <span className="block text-xs text-muted-foreground">{order.credits.replace(/\.?0+$/, '')} credits</span>}
                  </TableCell>
                  <TableCell>
                    {order.amount} {order.currency}
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className="block font-medium">{order.provider}</span>
                    {order.providerPaymentId && <span className="block text-muted-foreground">{order.providerPaymentId}</span>}
                    {order.refundNote && <span className="block text-muted-foreground">refund: {order.refundNote}</span>}
                    {order.customerReference ?? <span className="text-muted-foreground">not added</span>}{order.settlementNote && <span className="block text-muted-foreground">{order.settlementNote}</span>}</TableCell>
                  <TableCell>
                    <Badge variant={TONE[order.status]}>{order.status}</Badge>
                    {(order.status === 'failed' || order.failureCode) && (
                      <span className="mt-1 block max-w-[16rem] text-xs text-muted-foreground" data-testid="order-failure">
                        <span className="font-medium text-foreground">{FAILURE_LABEL[order.failureCode ?? 'unknown'] ?? order.failureCode}</span>
                        {order.failureMessage && <span className="block">“{order.failureMessage}”</span>}
                        {order.failureDetail && <span className="block break-words">{Object.entries(order.failureDetail).map(([key, value]) => `${key}: ${String(value)}`).join(' · ')}</span>}
                        {order.failedAt && <span className="block">{new Date(order.failedAt).toLocaleString()}</span>}
                        {!order.failureCode && <span className="block">No reason was kept for this payment.</span>}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="space-x-2 text-right">
                    {canWrite && order.status === 'paid' && (
                      <Button size="sm" variant="outline" disabled={refund.isPending} onClick={() => refundOrder(order)}>Refund</Button>
                    )}
                    {canWrite && order.status === 'pending' && (
                      <>
                        <Button size="sm" disabled={settle.isPending} onClick={() => confirmOrder(order)}>Confirm payment</Button>
                        <Button size="sm" variant="outline" disabled={cancel.isPending} onClick={() => void run(cancel.mutateAsync(order.id))}>Cancel</Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
