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
import { useAffiliates, usePromotionAction } from '../hooks';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

/**
 * The affiliate programme: affiliates and their codes, commission rules, referrals, and the commissions they earn. A commission is created pending and
 * stays pending until you approve or reject it. Approving records a decision only: nothing is paid, withdrawn or sent from here. No rate is built in;
 * you make the rules, and they start off.
 */
export default function AffiliatesPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useAffiliates();
  const act = usePromotionAction('affiliates', (work: () => Promise<unknown>) => work());
  const [error, setError] = useState<string | null>(null);
  const [affiliate, setAffiliate] = useState({ name: '', email: '' });
  const [code, setCode] = useState<Record<string, string>>({});
  const [rule, setRule] = useState({ name: '', type: 'percentage', value: '', currency: 'BDT' });
  const [referral, setReferral] = useState({ code: '', org: '' });
  const [basis, setBasis] = useState<Record<string, string>>({});
  const data = query.data;

  async function run(work: () => Promise<unknown>) {
    setError(null);
    try {
      await act.mutateAsync(work);
    } catch (failure) {
      setError(apiErrorMessage(failure, 'That change could not be saved.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Affiliate & Referrals" description="Affiliates, referral codes, commission rules and review. Commissions stay pending until you review them. Nothing here pays anyone." />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {query.isError && !data ? (
        <ErrorState title="Couldn't load affiliates" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <Card className="p-4">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={data.enabled} disabled={!canWrite} onChange={(event) => void run(() => promotionsApi.affiliateSwitch(event.target.checked))} />
              <span>
                <span className="font-medium">The affiliate programme is {data.enabled ? 'on' : 'off'}</span>
                <span className="block text-xs text-muted-foreground">While off, no referral can be recorded and no commission is created. You can still prepare affiliates, codes and rules.</span>
              </span>
            </label>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Affiliates</h2>
            {canWrite && (
              <div className="flex flex-wrap items-end gap-2">
                <input aria-label="Affiliate name" placeholder="Name" className={`${INPUT} w-48`} value={affiliate.name} onChange={(event) => setAffiliate({ ...affiliate, name: event.target.value })} />
                <input aria-label="Affiliate email" placeholder="Email" className={`${INPUT} w-64`} value={affiliate.email} onChange={(event) => setAffiliate({ ...affiliate, email: event.target.value })} />
                <Button size="sm" disabled={!affiliate.name.trim() || !affiliate.email.trim()} onClick={() => void run(() => promotionsApi.createAffiliate({ name: affiliate.name.trim(), email: affiliate.email.trim() }).then(() => setAffiliate({ name: '', email: '' })))}>
                  Add affiliate (pending)
                </Button>
              </div>
            )}
            {data.affiliates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No affiliates yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Affiliate</TableHead>
                    <TableHead>Codes</TableHead>
                    <TableHead>Referrals</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.affiliates.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        {row.name}
                        <span className="block text-xs text-muted-foreground">{row.email}</span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {row.codes.map((item) => item.code + (item.active ? '' : ' (off)')).join(', ') || '—'}
                        {canWrite && (
                          <span className="mt-1 flex gap-1">
                            <input aria-label={`New code for ${row.name}`} placeholder="NEWCODE" className={`${INPUT} h-7 w-28 text-xs`} value={code[row.id] ?? ''} onChange={(event) => setCode({ ...code, [row.id]: event.target.value })} />
                            <Button size="sm" variant="outline" disabled={!code[row.id]} aria-label={`Add code for ${row.name}`} onClick={() => void run(() => promotionsApi.addCode(row.id, code[row.id]!.trim()).then(() => setCode({ ...code, [row.id]: '' })))}>
                              Add
                            </Button>
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {row.referrals} ({row.converted} converted)
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'active' ? 'success' : 'outline'}>{row.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {canWrite && (
                          <Button size="sm" variant="outline" aria-label={`${row.status === 'active' ? 'Suspend' : 'Activate'} ${row.name}`} onClick={() => void run(() => promotionsApi.setAffiliateStatus(row.id, row.status === 'active' ? 'suspended' : 'active'))}>
                            {row.status === 'active' ? 'Suspend' : 'Activate'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Commission rules (no rate is built in; rules start off)</h2>
            {canWrite && (
              <div className="flex flex-wrap items-end gap-2">
                <input aria-label="Rule name" placeholder="Rule name" className={`${INPUT} w-48`} value={rule.name} onChange={(event) => setRule({ ...rule, name: event.target.value })} />
                <select aria-label="Commission type" className={INPUT} value={rule.type} onChange={(event) => setRule({ ...rule, type: event.target.value })}>
                  <option value="percentage">Percentage of the amount</option>
                  <option value="fixed_amount">Fixed amount</option>
                </select>
                <input aria-label="Commission value" placeholder="Value" className={`${INPUT} w-24`} value={rule.value} onChange={(event) => setRule({ ...rule, value: event.target.value })} />
                {rule.type === 'fixed_amount' && <input aria-label="Rule currency" className={`${INPUT} w-20`} value={rule.currency} onChange={(event) => setRule({ ...rule, currency: event.target.value.toUpperCase() })} />}
                <Button size="sm" disabled={!rule.name.trim() || !rule.value} onClick={() => void run(() => promotionsApi.createRule({ name: rule.name.trim(), commissionType: rule.type, value: rule.value, ...(rule.type === 'fixed_amount' ? { currency: rule.currency } : {}), enabled: false }).then(() => setRule({ ...rule, name: '', value: '' })))}>
                  Add rule (off)
                </Button>
              </div>
            )}
            {data.rules.length === 0 ? (
              <p className="text-sm text-muted-foreground">No rules. Without an enabled rule, converting a referral creates no commission.</p>
            ) : (
              <Table>
                <TableBody>
                  {data.rules.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.name}</TableCell>
                      <TableCell>{row.commission_type === 'percentage' ? `${Number(row.value)}%` : `${row.value} ${row.currency}`}</TableCell>
                      <TableCell>
                        <input aria-label={`${row.name} enabled`} type="checkbox" checked={row.enabled} disabled={!canWrite} onChange={(event) => void run(() => promotionsApi.setRuleEnabled(row.id, event.target.checked))} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Referrals</h2>
            {canWrite && (
              <div className="flex flex-wrap items-end gap-2">
                <input aria-label="Referral code" placeholder="CODE" className={`${INPUT} w-36`} value={referral.code} onChange={(event) => setReferral({ ...referral, code: event.target.value })} />
                <input aria-label="Referred workspace ID" placeholder="Workspace ID" className={`${INPUT} w-80`} value={referral.org} onChange={(event) => setReferral({ ...referral, org: event.target.value })} />
                <Button size="sm" variant="outline" disabled={!referral.code || !referral.org} onClick={() => void run(() => promotionsApi.recordReferral({ code: referral.code.trim(), organizationId: referral.org.trim() }).then(() => setReferral({ code: '', org: '' })))}>
                  Record referral
                </Button>
              </div>
            )}
            {data.referrals.length === 0 ? (
              <p className="text-sm text-muted-foreground">No referrals yet.</p>
            ) : (
              <Table>
                <TableBody>
                  {data.referrals.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        {row.organization_name ?? row.referred_organization_id}
                        <span className="block text-xs text-muted-foreground">
                          {row.affiliate_name} · {row.code}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'converted' ? 'success' : 'outline'}>{row.status}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {canWrite && row.status === 'referred' && (
                          <span className="flex gap-1">
                            <input aria-label={`Amount for ${row.code} ${row.organization_name ?? ''}`} placeholder="Amount (BDT)" className={`${INPUT} h-8 w-28`} value={basis[row.id] ?? ''} onChange={(event) => setBasis({ ...basis, [row.id]: event.target.value })} />
                            <Button size="sm" variant="outline" disabled={!basis[row.id]} aria-label={`Convert ${row.organization_name ?? row.id}`} onClick={() => void run(() => promotionsApi.convert(row.id, { basisAmount: basis[row.id]!, currency: 'BDT' }))}>
                              Convert
                            </Button>
                            <Button size="sm" variant="outline" aria-label={`Reject ${row.organization_name ?? row.id}`} onClick={() => void run(() => promotionsApi.reject(row.id))}>
                              Reject
                            </Button>
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Commissions</h2>
            {data.report.length > 0 && (
              <p className="text-xs text-muted-foreground">{data.report.map((row) => `${row.status}: ${row.n} (${row.total} ${row.currency})`).join(' · ')}</p>
            )}
            {data.commissions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No commissions.</p>
            ) : (
              <Table>
                <TableBody>
                  {data.commissions.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        {row.affiliate_name}
                        <span className="block text-xs text-muted-foreground">
                          {row.rule_name} on {row.basis_amount} {row.currency}
                        </span>
                      </TableCell>
                      <TableCell>
                        {row.amount} {row.currency}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'destructive' : 'outline'}>{row.status}</Badge>
                      </TableCell>
                      <TableCell className="space-x-2 whitespace-nowrap">
                        {canWrite && row.status === 'pending' && (
                          <>
                            <Button size="sm" variant="outline" aria-label={`Approve commission for ${row.affiliate_name}`} onClick={() => void run(() => promotionsApi.review(row.id, 'approved'))}>
                              Approve
                            </Button>
                            <Button size="sm" variant="outline" aria-label={`Reject commission for ${row.affiliate_name}`} onClick={() => void run(() => promotionsApi.review(row.id, 'rejected'))}>
                              Reject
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
        </>
      )}
    </div>
  );
}
