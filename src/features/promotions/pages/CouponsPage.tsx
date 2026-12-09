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
import { promotionsApi } from '../api';
import { useCoupons, usePromotionAction } from '../hooks';
import type { CouponCheck, CouponStatus, DiscountType } from '../types';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
const TONE: Record<CouponStatus, 'success' | 'outline' | 'destructive'> = { active: 'success', disabled: 'outline', archived: 'destructive' };

/**
 * Platform coupons: discounts OrmiTech itself could give. Created disabled; nothing can use one until the feature is switched on here and the coupon is
 * enabled. A coupon is checked and recorded, never applied to an invoice or subscription. Archiving is final.
 */
export default function CouponsPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useCoupons();
  const toggle = usePromotionAction('coupons', promotionsApi.couponSwitch);
  const create = usePromotionAction('coupons', promotionsApi.createCoupon);
  const setStatus = usePromotionAction('coupons', ({ id, status }: { id: string; status: CouponStatus }) => promotionsApi.setCouponStatus(id, status));
  const [form, setForm] = useState({ code: '', name: '', type: 'percentage' as DiscountType, value: '', currency: 'BDT', min: '', max: '', perOrg: '1' });
  const [error, setError] = useState<string | null>(null);
  const [probe, setProbe] = useState({ code: '', org: '', amount: '', currency: 'BDT' });
  const [result, setResult] = useState<CouponCheck | null>(null);
  const data = query.data;

  async function run(work: Promise<unknown>) {
    setError(null);
    try {
      await work;
    } catch (failure) {
      setError(apiErrorMessage(failure, 'That change could not be saved.'));
    }
  }

  const add = () =>
    run(
      create
        .mutateAsync({
          code: form.code.trim(),
          name: form.name.trim(),
          discountType: form.type,
          discountValue: form.value,
          ...(form.type === 'fixed_amount' ? { currency: form.currency } : {}),
          ...(form.min ? { minPurchaseAmount: form.min } : {}),
          ...(form.max ? { maxRedemptions: Number(form.max) } : {}),
          perOrgLimit: Number(form.perOrg) || 1,
        })
        .then(() => setForm({ ...form, code: '', name: '', value: '', min: '', max: '' })),
    );

  async function check() {
    setError(null);
    setResult(null);
    try {
      setResult(await promotionsApi.checkCoupon({ code: probe.code.trim(), organizationId: probe.org.trim(), amount: probe.amount, currency: probe.currency }));
    } catch (failure) {
      setError(apiErrorMessage(failure, 'The check could not run.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Coupons & Promos" description="Platform coupons. Internal controls only: a coupon is checked and recorded here, never applied to an invoice or subscription." />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {query.isError && !data ? (
        <ErrorState title="Couldn't load coupons" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <Card className="p-4">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={data.enabled} disabled={!canWrite || toggle.isPending} onChange={(event) => void run(toggle.mutateAsync(event.target.checked))} />
              <span>
                <span className="font-medium">Platform coupons are {data.enabled ? 'on' : 'off'}</span>
                <span className="block text-xs text-muted-foreground">While off, no coupon can be checked or redeemed. You can still prepare coupons.</span>
              </span>
            </label>
          </Card>

          {canWrite && (
            <Card className="space-y-3 p-4">
              <h2 className="text-sm font-medium">New coupon (created disabled)</h2>
              <div className="flex flex-wrap items-end gap-2">
                <input aria-label="Coupon code" placeholder="CODE" className={`${INPUT} w-36`} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} />
                <input aria-label="Coupon name" placeholder="Name" className={`${INPUT} w-48`} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                <select aria-label="Discount type" className={INPUT} value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as DiscountType })}>
                  <option value="percentage">Percentage</option>
                  <option value="fixed_amount">Fixed amount</option>
                </select>
                <input aria-label="Discount value" placeholder={form.type === 'percentage' ? '% off' : 'Amount off'} className={`${INPUT} w-28`} value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} />
                {form.type === 'fixed_amount' && <input aria-label="Currency" className={`${INPUT} w-20`} value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })} />}
                <input aria-label="Minimum purchase" placeholder="Min purchase" className={`${INPUT} w-32`} value={form.min} onChange={(event) => setForm({ ...form, min: event.target.value })} />
                <input aria-label="Total uses" placeholder="Total uses" className={`${INPUT} w-28`} value={form.max} onChange={(event) => setForm({ ...form, max: event.target.value })} />
                <input aria-label="Uses per workspace" placeholder="Per workspace" className={`${INPUT} w-28`} value={form.perOrg} onChange={(event) => setForm({ ...form, perOrg: event.target.value })} />
                <Button size="sm" disabled={!form.code.trim() || !form.name.trim() || !form.value || create.isPending} onClick={() => void add()}>
                  Create
                </Button>
              </div>
            </Card>
          )}

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Coupons</h2>
            {data.coupons.length === 0 ? (
              <p className="text-sm text-muted-foreground">No coupons yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Limits</TableHead>
                    <TableHead>Used</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell>
                        <code className="text-xs">{coupon.code}</code>
                        <span className="block text-xs text-muted-foreground">{coupon.name}</span>
                      </TableCell>
                      <TableCell>{coupon.discountType === 'percentage' ? `${Number(coupon.discountValue)}%` : `${coupon.discountValue} ${coupon.currency}`}</TableCell>
                      <TableCell className="text-xs">
                        min {coupon.minPurchaseAmount} · {coupon.maxRedemptions ?? '∞'} total · {coupon.perOrgLimit} per workspace
                        {coupon.endsAt ? ` · until ${new Date(coupon.endsAt).toLocaleDateString()}` : ''}
                      </TableCell>
                      <TableCell>{coupon.redemptionCount}</TableCell>
                      <TableCell>
                        <Badge variant={TONE[coupon.status]}>{coupon.status}</Badge>
                      </TableCell>
                      <TableCell className="space-x-2 whitespace-nowrap">
                        {canWrite && coupon.status !== 'archived' && (
                          <>
                            <Button size="sm" variant="outline" aria-label={`${coupon.status === 'active' ? 'Disable' : 'Enable'} ${coupon.code}`} onClick={() => void run(setStatus.mutateAsync({ id: coupon.id, status: coupon.status === 'active' ? 'disabled' : 'active' }))}>
                              {coupon.status === 'active' ? 'Disable' : 'Enable'}
                            </Button>
                            <Button size="sm" variant="outline" aria-label={`Archive ${coupon.code}`} onClick={() => void run(setStatus.mutateAsync({ id: coupon.id, status: 'archived' }))}>
                              Archive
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
            <h2 className="text-sm font-medium">Check a coupon (records nothing)</h2>
            <div className="flex flex-wrap items-end gap-2">
              <input aria-label="Check code" placeholder="CODE" className={`${INPUT} w-36`} value={probe.code} onChange={(event) => setProbe({ ...probe, code: event.target.value })} />
              <input aria-label="Workspace ID" placeholder="Workspace ID" className={`${INPUT} w-80`} value={probe.org} onChange={(event) => setProbe({ ...probe, org: event.target.value })} />
              <input aria-label="Check amount" placeholder="Amount" className={`${INPUT} w-28`} value={probe.amount} onChange={(event) => setProbe({ ...probe, amount: event.target.value })} />
              <input aria-label="Check currency" className={`${INPUT} w-20`} value={probe.currency} onChange={(event) => setProbe({ ...probe, currency: event.target.value.toUpperCase() })} />
              <Button size="sm" variant="outline" disabled={!probe.code || !probe.org || !probe.amount} onClick={() => void check()}>
                Check
              </Button>
            </div>
            {result && <p role="status" className="text-sm">{result.ok ? `Eligible: takes off ${result.discount}, payable ${result.payable}.` : `Not eligible: ${result.reason}`}</p>}
          </Card>
        </>
      )}
    </div>
  );
}
