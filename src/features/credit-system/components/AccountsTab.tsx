import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LoadFailed } from '@/features/ai-catalog/components/LoadFailed';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { formatCredits, formatUsd, formatWhen } from '../format';
import { useCreditAccount, useCreditAccounts, useDowngradeAccount, useExtendAccount, useRenewalSettings, useSaveRenewalSettings, useSaveTrialSettings, useSetAccountHold, useSetAccountPeriod } from '../hooks';
import type { PlanPeriod } from '../types';
import { BudgetCell, BudgetSummary, CreditHistory, LiabilityTile } from './CreditUsage';
import { Notice, Problem, Stat, type NoticeState } from './shared';

const SOURCE_LABEL: Record<string, string> = { plan: 'Plan credit', legacy: 'Earlier grant (converted)', legacy_grant: 'Earlier grant (converted)' };

/** How the money flows, in the words an operator uses. Shown above the list so nobody has to ask. */
function Guide() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">How credits work</CardTitle>
        <CardDescription>Nothing here is typed in by hand per customer. A plan is chosen on the user’s page; the credits follow.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>
            <span className="font-medium text-foreground">Budgets tab:</span> give each plan a USD budget and a markup. That budget becomes credits at the credit value on the Settings tab.
          </li>
          <li>
            <span className="font-medium text-foreground">This tab:</span> every user has one plan (new sign-ups start on Free). Change it here and the credits for that plan are added to the user’s main wallet by themselves.
          </li>
          <li>
            <span className="font-medium text-foreground">One wallet per user:</span> all the workspaces a user owns spend from the same balance. A renewal replaces the unused plan credits of the old period; bought credits always stay. Moving to another plan takes nothing away.
          </li>
          <li>
            <span className="font-medium text-foreground">Settings tab:</span> switch the mode to Enforce when you are ready for the balance to be required. Every request is charged at the provider’s real cost plus the plan markup.
          </li>
        </ol>
      </CardContent>
    </Card>
  );
}

const STATE_LABEL: Record<PlanPeriod['state'], string> = { none: 'No end date', active: 'Active', expiring: 'Ending soon', grace: 'In grace', lapsed: 'Ended, closed' };

/** The plan, its interval, when the paid period ends and what state that is in. */
function PeriodBadge({ period }: { period: PlanPeriod }) {
  if (period.state === 'none') return null;
  const tone = period.state === 'active' ? 'outline' : 'warning';
  return (
    <Badge variant={tone} className="ml-1">
      {STATE_LABEL[period.state]}
      {period.periodEnd ? ` · ${formatWhen(period.periodEnd)}` : ''}
    </Badge>
  );
}

/** A `datetime-local` value (the admin's own clock) to an ISO date, or the other way round. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function Account({ userId, canWrite }: { userId: string; canWrite: boolean }) {
  const query = useCreditAccount(userId);
  const setHold = useSetAccountHold();
  const setPeriod = useSetAccountPeriod();
  const extend = useExtendAccount();
  const downgrade = useDowngradeAccount();
  const [extending, setExtending] = useState<{ days: string; reason: string } | null>(null);
  const [downgrading, setDowngrading] = useState<{ reason: string } | null>(null);
  const [editing, setEditing] = useState<{ end: string; interval: 'monthly' | 'yearly'; reason: string } | null>(null);
  const [holding, setHolding] = useState<{ held: boolean; reason: string } | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [historyWorkspace, setHistoryWorkspace] = useState('');

  if (query.isLoading) return <Skeleton className="h-64 w-full" />;
  if (query.isError || !query.data) return <LoadFailed error={query.error} what="this account" onRetry={() => void query.refetch()} />;
  const data = query.data;

  return (
    <div className="space-y-4">
      <Notice notice={notice} onDismiss={() => setNotice(null)} />
      <div>
        <p className="text-base font-semibold">{data.user.name}</p>
        <p className="text-sm text-muted-foreground">{data.user.email}</p>
      </div>
      {data.wallet.figures && <BudgetSummary figures={data.wallet.figures} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total allocated" value={`${formatCredits(data.wallet.allocatedCredits)} credits`} hint={`${formatUsd(data.wallet.allocatedUsd)} of plan budget`} />
        <Stat label="Total balance" value={`${formatCredits(String(Number(data.wallet.availableCredits) + Number(data.wallet.heldCredits)))} credits`} hint="Available plus held. A held amount is not spent yet." />
        <Stat label="Available" value={`${formatCredits(data.wallet.availableCredits)} credits`} hint={`${formatCredits(data.wallet.heldCredits)} held for requests in progress`} />
        <Stat label="Used" value={`${formatCredits(data.wallet.usedCredits)} credits`} />
        <Stat label="Plan" value={data.plan.slug} hint={data.plan.updatedAt ? `changed ${formatWhen(data.plan.updatedAt)}` : 'default for new users'} />
      </div>

      <section aria-label="Plan period" className="space-y-2 rounded-md border p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Plan period</h3>
          {canWrite && data.plan.slug !== 'free' && (
            <Button type="button" variant="outline" size="sm" onClick={() => { setPeriod.reset(); setEditing({ end: toLocalInput(data.plan.period.periodEnd), interval: data.plan.period.interval ?? 'monthly', reason: '' }); }}>
              Set end date
            </Button>
          )}
          {canWrite && (data.plan.slug !== 'free' || data.plan.period.state === 'lapsed') && (
            <Button type="button" variant="outline" size="sm" onClick={() => { extend.reset(); setExtending({ days: '30', reason: '' }); }}>
              Extend
            </Button>
          )}
          {canWrite && data.plan.slug !== 'free' && (
            <Button type="button" variant="outline" size="sm" onClick={() => { downgrade.reset(); setDowngrading({ reason: '' }); }}>
              Downgrade to Free now
            </Button>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">Interval</dt><dd>{data.plan.period.interval ?? '—'}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Period ends</dt><dd>{data.plan.period.periodEnd ? formatWhen(data.plan.period.periodEnd) : 'No end date'}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Grace ends ({data.plan.period.graceDays} days later)</dt><dd>{data.plan.period.graceEndsAt ? formatWhen(data.plan.period.graceEndsAt) : '—'}</dd></div>
          <div><dt className="text-xs text-muted-foreground">State</dt><dd>{STATE_LABEL[data.plan.period.state]}{data.plan.period.state === 'lapsed' && data.plan.period.renewPlanSlug ? ` (was ${data.plan.period.renewPlanSlug})` : ''}</dd></div>
        </dl>
        <p className="text-xs text-muted-foreground">After the end date the plan keeps working for {data.plan.period.graceDays} days (the AI answers while credit lasts), then the workspace closes on the same plan until it is renewed: only the inbox stays, and orders and broadcasts while credit remains. Conversations and credit are kept. A paid plan with no end date never expires. Setting a plan on the user&apos;s page clears the end date.</p>
      </section>

      {data.hold.active && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
          <p>
            <span className="font-medium">Credit is on hold.</span> The AI does not answer in any workspace of this user{data.hold.since ? ` since ${formatWhen(data.hold.since)}` : ''}
            {data.hold.reason ? `: ${data.hold.reason}` : ''}. A person can still reply.
          </p>
          {canWrite && (
            <Button type="button" variant="outline" onClick={() => { setHold.reset(); setHolding({ held: false, reason: '' }); }}>
              Lift the hold
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline">
          <Link to={`${ROUTES.users}/${userId}`}>Change plan or add-ons</Link>
        </Button>
        {canWrite && !data.hold.active && (
          <Button type="button" variant="outline" onClick={() => { setHold.reset(); setHolding({ held: true, reason: '' }); }}>
            Hold this user’s credit
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">The plan is set on the user’s Plan &amp; features page, not here. It belongs to the user: every workspace they own follows it. A hold works the same way, for all of their workspaces.</p>

      <section aria-label="Used per workspace" className="space-y-2">
        <h3 className="text-sm font-semibold">Used per workspace</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Workspace</TableHead>
              <TableHead className="text-right">AI uses</TableHead>
              <TableHead className="text-right">Credits used</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.workspaces.map((row) => (
              <TableRow key={row.organizationId}>
                <TableCell>
                  <button type="button" className="text-left hover:underline" aria-pressed={historyWorkspace === row.organizationId} onClick={() => setHistoryWorkspace(row.organizationId)}>
                    {row.name}
                  </button>
                </TableCell>
                <TableCell className="text-right tabular-nums">{row.uses}</TableCell>
                <TableCell className="text-right tabular-nums">{formatCredits(row.usedCredits)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <CreditHistory userId={userId} workspaces={data.workspaces} workspaceId={historyWorkspace} onWorkspace={setHistoryWorkspace} usedByWorkspace={new Map(data.workspaces.map((row) => [row.organizationId, row.usedCredits]))} totalUsed={data.wallet.usedCredits} />
      <p className="text-xs text-muted-foreground">All workspaces of a user share one wallet, so the budget belongs to the user; a workspace shows what it used.</p>

      <section aria-label="Recent use" className="space-y-2">
        <h3 className="text-sm font-semibold">Recent use (date and time)</h3>
        {data.recentUse.length === 0 ? (
          <p className="text-sm text-muted-foreground">No credit has been used yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead className="text-right">Credits</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recentUse.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatWhen(row.createdAt)}</TableCell>
                  <TableCell>{row.workspaceName ?? 'Removed workspace'}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCredits(row.credits)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section aria-label="Allocations" className="space-y-2">
        <h3 className="text-sm font-semibold">Credit allocated by plan</h3>
        {data.allocations.length === 0 ? (
          <p className="text-sm text-muted-foreground">No credit has been allocated yet. It is added by itself the first time the user’s AI is used or the plan is set.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Budget added</TableHead>
                <TableHead className="text-right">Credits added</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.allocations.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatWhen(row.createdAt)}</TableCell>
                  <TableCell>{row.source.startsWith('legacy') ? <span className="text-muted-foreground">—</span> : <Badge variant="outline">{row.planSlug}</Badge>}</TableCell>
                  <TableCell>{SOURCE_LABEL[row.source] ?? row.source}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatUsd(row.usdGranted)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCredits(row.credits)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      {extending && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || extend.isPending ? undefined : setExtending(null))}
          title={`Extend the plan of ${data.user.name}`}
          description="Adds days from the current end (or from today once it has passed). A plan that already ended opens again. Recorded in the audit log."
          confirmLabel="Extend"
          isPending={extend.isPending}
          onConfirm={() =>
            extend.mutate(
              { userId, days: Number(extending.days), reason: extending.reason.trim() },
              { onSuccess: () => { setNotice({ message: `The plan was extended by ${extending.days} days.`, tone: 'success' }); setExtending(null); } },
            )
          }
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="extend-days">Days to add</Label>
              <Input id="extend-days" type="number" min={1} max={366} value={extending.days} onChange={(event) => setExtending({ ...extending, days: event.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="extend-reason">Why (kept in the audit log)</Label>
              <Input id="extend-reason" value={extending.reason} autoComplete="off" maxLength={300} onChange={(event) => setExtending({ ...extending, reason: event.target.value })} />
            </div>
          </div>
          {extend.error ? <Problem>{apiErrorMessage(extend.error, 'The plan could not be extended.')}</Problem> : null}
        </ConfirmDialog>
      )}

      {downgrading && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || downgrade.isPending ? undefined : setDowngrading(null))}
          title={`Put ${data.user.name} back on Free now?`}
          description="The same as the automatic downgrade, without waiting for the grace. Conversations, customers and bought credit are kept; they can renew any time."
          confirmLabel="Downgrade"
          destructive
          isPending={downgrade.isPending}
          onConfirm={() =>
            downgrade.mutate(
              { userId, reason: downgrading.reason.trim() },
              { onSuccess: () => { setNotice({ message: 'The user is back on Free.', tone: 'success' }); setDowngrading(null); } },
            )
          }
        >
          <div className="space-y-1.5">
            <Label htmlFor="downgrade-reason">Why (kept in the audit log)</Label>
            <Input id="downgrade-reason" value={downgrading.reason} autoComplete="off" maxLength={300} onChange={(event) => setDowngrading({ reason: event.target.value })} />
          </div>
          {downgrade.error ? <Problem>{apiErrorMessage(downgrade.error, 'The plan could not be changed.')}</Problem> : null}
        </ConfirmDialog>
      )}

      {editing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || setPeriod.isPending ? undefined : setEditing(null))}
          title={`Plan end date for ${data.user.name}`}
          description="Moves when the paid period ends. Leave the date empty to remove it (the plan then never expires). Recorded in the audit log."
          confirmLabel="Save"
          isPending={setPeriod.isPending}
          onConfirm={() =>
            setPeriod.mutate(
              { userId, periodEnd: editing.end ? new Date(editing.end).toISOString() : null, interval: editing.interval, reason: editing.reason.trim() },
              {
                onSuccess: () => {
                  setNotice({ message: 'The plan end date was saved.', tone: 'success' });
                  setEditing(null);
                },
              },
            )
          }
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="period-end">Ends at</Label>
              <Input id="period-end" type="datetime-local" value={editing.end} onChange={(event) => setEditing({ ...editing, end: event.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="period-interval">Interval</Label>
              <select id="period-interval" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={editing.interval} onChange={(event) => setEditing({ ...editing, interval: event.target.value as 'monthly' | 'yearly' })}>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="period-reason">Why (kept in the audit log)</Label>
              <Input id="period-reason" value={editing.reason} autoComplete="off" maxLength={300} onChange={(event) => setEditing({ ...editing, reason: event.target.value })} />
            </div>
          </div>
          {setPeriod.error ? <Problem>{apiErrorMessage(setPeriod.error, 'The end date could not be saved.')}</Problem> : null}
        </ConfirmDialog>
      )}

      {holding && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || setHold.isPending ? undefined : setHolding(null))}
          title={holding.held ? `Hold the credit of ${data.user.name}?` : `Lift the hold on ${data.user.name}?`}
          description={holding.held ? 'The AI stops answering in every workspace of this user, whatever the credit mode. A person can still reply, and the credit in the wallet is kept.' : 'The AI answers again, at once, in every workspace of this user.'}
          confirmLabel={holding.held ? 'Hold credit' : 'Lift hold'}
          destructive={holding.held}
          isPending={setHold.isPending}
          onConfirm={() =>
            setHold.mutate(
              { userId, held: holding.held, reason: holding.reason.trim() },
              {
                onSuccess: () => {
                  setNotice({ message: holding.held ? 'The credit is on hold. The AI no longer answers for this user.' : 'The hold was lifted. The AI answers again.', tone: 'success' });
                  setHolding(null);
                },
              },
            )
          }
        >
          {holding.held && (
            <div className="space-y-1.5">
              <Label htmlFor="hold-reason">Why (kept in the audit log)</Label>
              <Input id="hold-reason" value={holding.reason} autoComplete="off" maxLength={500} onChange={(event) => setHolding({ ...holding, reason: event.target.value })} />
            </div>
          )}
          {setHold.error ? <Problem>{apiErrorMessage(setHold.error, 'The hold could not be changed.')}</Problem> : null}
        </ConfirmDialog>
      )}

    </div>
  );
}

/** The renewal timing: how long a plan keeps working after its period ends, and when reminders go out. Saved to the database; applies from the next hourly check. */
function RenewalSettingsCard({ canWrite }: { canWrite: boolean }) {
  const query = useRenewalSettings();
  const save = useSaveRenewalSettings();
  const [draft, setDraft] = useState<{ grace: string; reminders: string } | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  if (query.isLoading) return <Skeleton className="h-32 w-full" />;
  if (query.isError || !query.data) return <LoadFailed error={query.error} what="the renewal settings" onRetry={() => void query.refetch()} />;
  const current = query.data;
  const value = draft ?? { grace: String(current.graceDays), reminders: current.reminderDays.join(', ') };
  const reminders = value.reminders.split(/[ ,]+/).filter(Boolean).map(Number);
  const valid = Number.isInteger(Number(value.grace)) && Number(value.grace) >= 0 && Number(value.grace) <= 60 && reminders.length <= 6 && reminders.every((day) => Number.isInteger(day) && day >= 1 && day <= 60);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Renewal settings</CardTitle>
        <CardDescription>
          After a paid plan&apos;s period ends it keeps working for the grace days (the AI answers while credit lasts), then the workspace closes on the same plan until it is renewed. Reminders go out by email and in the app on each reminder day before the end, on the day it ends, and when it closes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Notice notice={notice} onDismiss={() => setNotice(null)} />
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="grace-days">Grace days (0 to 60)</Label>
            <Input id="grace-days" type="number" min={0} max={60} className="w-32" disabled={!canWrite} value={value.grace} onChange={(event) => setDraft({ ...value, grace: event.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reminder-days">Reminder days before the end</Label>
            <Input id="reminder-days" className="w-56" disabled={!canWrite} value={value.reminders} placeholder="7, 3, 1" onChange={(event) => setDraft({ ...value, reminders: event.target.value })} />
          </div>
          {canWrite && (
            <Button
              type="button"
              disabled={!valid || save.isPending || draft === null}
              onClick={() =>
                save.mutate(
                  { graceDays: Number(value.grace), reminderDays: reminders, version: current.version },
                  { onSuccess: () => { setDraft(null); setNotice({ message: 'Saved. It applies from the next hourly check.', tone: 'success' }); } },
                )
              }
            >
              Save
            </Button>
          )}
        </div>
        {!valid && <p className="text-xs text-destructive">Grace is 0 to 60 days; reminders are up to 6 whole days, each 1 to 60.</p>}
        {save.error ? <Problem>{apiErrorMessage(save.error, 'The renewal settings could not be saved.')}</Problem> : null}
      </CardContent>
    </Card>
  );
}

/** Every user's main wallet: plan, what was allocated, what is left, what each workspace used and when. The plan is set on the user’s Plan & features page. */
export function AccountsTab({ canWrite }: { canWrite: boolean }) {
  const [term, setTerm] = useState('');
  const [applied, setApplied] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const list = useCreditAccounts(applied);

  return (
    <div className="space-y-6">
      <Guide />
      <RenewalSettingsCard canWrite={canWrite} />
      <TrialSettingsCard canWrite={canWrite} />
      <LiabilityTile />
      <Card>
        <CardHeader>
          <CardTitle>Accounts</CardTitle>
          <CardDescription>Find a user by name, email or user ID. Pick one to see their wallet.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form className="flex flex-wrap items-end gap-3" noValidate onSubmit={(event) => { event.preventDefault(); setSelected(null); setApplied(term.trim()); }}>
            <div className="space-y-1.5">
              <Label htmlFor="account-search">Name, email or user ID</Label>
              <Input id="account-search" value={term} autoComplete="off" className="w-96 max-w-full" onChange={(event) => setTerm(event.target.value)} />
            </div>
            <Button type="submit" variant="outline">
              <Search className="size-4" aria-hidden /> Find
            </Button>
          </form>
          {list.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : list.isError || !list.data ? (
            <LoadFailed error={list.error} what="the accounts" onRetry={() => void list.refetch()} />
          ) : list.data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No user matches.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Workspaces</TableHead>
                  <TableHead className="text-right">Allocated</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Used</TableHead>
                  <TableHead>Budget used</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.items.map((row) => (
                  <TableRow key={row.userId} data-state={selected === row.userId ? 'selected' : undefined}>
                    <TableCell>
                      <button type="button" className="text-left hover:underline" aria-pressed={selected === row.userId} onClick={() => setSelected(row.userId)}>
                        <span className="font-medium">{row.name}</span>
                        <span className="block text-xs text-muted-foreground">{row.email}</span>
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{row.planSlug}</Badge>
                      <PeriodBadge period={row.period} />
                      {row.onHold && (
                        <Badge variant="warning" className="ml-1">
                          On hold
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.workspaces}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCredits(row.allocatedCredits)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCredits(row.availableCredits)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCredits(row.usedCredits)}</TableCell>
                    <TableCell>
                      <BudgetCell figures={row.figures} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {selected && (
        <Card>
          <CardContent className="p-4">
            <Account key={selected} userId={selected} canWrite={canWrite} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** The free trial: how long, with how much credit, and from when. Until a start date is saved, nothing about the Free plan changes. */
function TrialSettingsCard({ canWrite }: { canWrite: boolean }) {
  const query = useRenewalSettings();
  const save = useSaveTrialSettings();
  const [draft, setDraft] = useState<{ days: string; credits: string; liveAt: string } | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const current = query.data;
  // The renewal card above already shows loading and errors for the same request.
  if (!current || current.trialDays === undefined) return null;
  const value = draft ?? { days: String(current.trialDays), credits: String(current.trialCredits ?? 0), liveAt: toLocalInput(current.trialLiveAt ?? null) };
  const whole = (text: string, min: number, max: number) => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
  const valid = whole(value.days, 1, 90) && whole(value.credits, 0, 100_000);
  const live = Boolean(current.trialLiveAt && new Date(current.trialLiveAt).getTime() <= Date.now());
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Free trial</CardTitle>
        <CardDescription>
          {current.trialLiveAt
            ? live
              ? `The free trial is on since ${formatWhen(current.trialLiveAt)}.`
              : `The free trial starts ${formatWhen(current.trialLiveAt)}. Existing free accounts have been, or will be, told before it.`
            : 'The free trial is off: the Free plan works as before. Set a start date to turn it on.'}{' '}
          Days and credits count for trials that start after the save. A trial that is running keeps its own.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Notice notice={notice} onDismiss={() => setNotice(null)} />
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="trial-days">Trial days (1 to 90)</Label>
            <Input id="trial-days" type="number" min={1} max={90} className="w-32" disabled={!canWrite} value={value.days} onChange={(event) => setDraft({ ...value, days: event.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="trial-credits">Trial credits</Label>
            <Input id="trial-credits" type="number" min={0} max={100000} className="w-32" disabled={!canWrite} value={value.credits} onChange={(event) => setDraft({ ...value, credits: event.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="trial-start">Starts on (empty: off)</Label>
            <Input id="trial-start" type="datetime-local" className="w-56" disabled={!canWrite} value={value.liveAt} onChange={(event) => setDraft({ ...value, liveAt: event.target.value })} />
          </div>
          {canWrite && (
            <Button
              type="button"
              disabled={!valid || save.isPending || draft === null}
              onClick={() =>
                save.mutate(
                  {
                    trialDays: Number(value.days),
                    trialCredits: Number(value.credits),
                    // An untouched date keeps its exact moment: the input only shows minutes.
                    trialLiveAt: value.liveAt === toLocalInput(current.trialLiveAt ?? null) ? (current.trialLiveAt ?? null) : value.liveAt ? new Date(value.liveAt).toISOString() : null,
                    version: current.version,
                  },
                  { onSuccess: () => { setDraft(null); setNotice({ message: 'Saved.', tone: 'success' }); } },
                )
              }
            >
              Save trial
            </Button>
          )}
        </div>
        {save.error ? <Problem>{apiErrorMessage(save.error, 'The trial settings could not be saved.')}</Problem> : null}
      </CardContent>
    </Card>
  );
}
