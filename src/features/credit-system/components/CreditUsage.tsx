import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LoadFailed } from '@/features/ai-catalog/components/LoadFailed';
import { formatCredits, formatUsd, formatWhen } from '../format';
import { useCreditHistory, useCreditLiability } from '../hooks';
import type { HistoryFilters, HistoryType, WalletFigures } from '../types';
import { Stat } from './shared';

const TYPE_LABEL: Record<HistoryType, string> = { hold: 'Hold', release: 'Release', charge: 'Charge' };
const SELECT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

/** How much of the budget is used, for the bar only: the figures themselves stay the server's text. */
export function usedPercent(figures: WalletFigures): number {
  const budget = Number(figures.budgetCredits);
  if (!(budget > 0)) return 0;
  return Math.min(100, Math.max(0, Math.round((Number(figures.usedCredits) / budget) * 100)));
}

function Bar({ percent }: { percent: number }) {
  return (
    <div role="progressbar" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 w-full min-w-24 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}

const rateNote = (figures: WalletFigures) =>
  figures.creditsPerUsd
    ? `USD is provider cost at ${formatCredits(figures.creditsPerUsd)} credits = $1, from the credit settings and this plan's markup as they are now.`
    : 'USD is not available: the credit value or this plan’s markup is not decided.';

/** One row of the accounts list: used of budget, in USD, with the bar. */
export function BudgetCell({ figures }: { figures?: WalletFigures | undefined }) {
  if (!figures) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="space-y-1" title={rateNote(figures)}>
      <p className="whitespace-nowrap text-xs tabular-nums">
        {formatUsd(figures.usedUsd)} of {formatUsd(figures.budgetUsd)} ({usedPercent(figures)}%)
      </p>
      <Bar percent={usedPercent(figures)} />
    </div>
  );
}

export function BudgetSummary({ figures }: { figures: WalletFigures }) {
  const stat = (label: string, usd: string | null, credits: string) => <Stat label={label} value={formatUsd(usd)} hint={`${formatCredits(credits)} credits`} />;
  return (
    <section aria-label="Budget and use" className="space-y-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stat('Total budget', figures.budgetUsd, figures.budgetCredits)}
        {stat('Spent', figures.usedUsd, figures.usedCredits)}
        {stat('Left', figures.remainingUsd, figures.remainingCredits)}
      </div>
      <Bar percent={usedPercent(figures)} />
      <p className="text-xs text-muted-foreground">
        {usedPercent(figures)}% used. Budget is spent plus left; left includes credit held for requests in progress. {rateNote(figures)}
      </p>
    </section>
  );
}

export function LiabilityTile() {
  const query = useCreditLiability();
  if (query.isLoading) return <Skeleton className="h-24 w-full" />;
  if (query.isError || !query.data?.outstandingCredits) return <LoadFailed error={query.error} what="the liability" onRetry={() => void query.refetch()} />;
  const { outstandingUsd, outstandingCredits, creditsWithoutRate } = query.data;
  const note = Number(creditsWithoutRate) > 0 ? ` ${formatCredits(creditsWithoutRate)} credits have no USD rate and are not in the dollar figure.` : '';
  return <Stat label="Total liability (all unspent credit)" value={formatUsd(outstandingUsd)} hint={`${formatCredits(outstandingCredits)} credits.${note} The OpenRouter balance is not read here; compare it in OpenRouter.`} />;
}

interface Workspace {
  organizationId: string;
  name: string;
}

/** Every hold, release and charge of one user, filtered by workspace, date and type, 50 at a time. */
export function CreditHistory({ userId, workspaces, workspaceId, onWorkspace, usedByWorkspace, totalUsed }: { userId: string; workspaces: Workspace[]; workspaceId: string; onWorkspace: (id: string) => void; usedByWorkspace: Map<string, string>; totalUsed: string }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [type, setType] = useState<HistoryType | ''>('');
  const filters: HistoryFilters = {
    ...(workspaceId ? { workspaceId } : {}),
    ...(from ? { from: new Date(`${from}T00:00:00`).toISOString() } : {}),
    // The "to" day is included: the API's bound is exclusive, so it is the start of the next day.
    ...(to ? { to: new Date(new Date(`${to}T00:00:00`).getTime() + 86_400_000).toISOString() } : {}),
    ...(type ? { type } : {}),
  };
  const query = useCreditHistory(userId, filters);
  const rows = query.data?.pages.flatMap((page) => page.items ?? []) ?? [];
  const charged = query.data?.pages[0]?.chargedCredits;
  // With no date filter the charges must add up to the used figure above. If they do not, say so: it is a bug.
  const expected = workspaceId ? (usedByWorkspace.get(workspaceId) ?? '0') : totalUsed;
  const mismatch = !from && !to && charged !== undefined && Math.abs(Number(charged) - Number(expected)) > 1e-6;

  return (
    <section aria-label="Credit history" className="space-y-3">
      <h3 className="text-sm font-semibold">Credit history</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="history-workspace">Workspace</Label>
          <select id="history-workspace" className={`${SELECT} block`} value={workspaceId} onChange={(event) => onWorkspace(event.target.value)}>
            <option value="">All workspaces</option>
            {workspaces.map((row) => (
              <option key={row.organizationId} value={row.organizationId}>
                {row.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="history-from">From</Label>
          <Input id="history-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="history-to">To</Label>
          <Input id="history-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="history-type">Type</Label>
          <select id="history-type" className={`${SELECT} block`} value={type} onChange={(event) => setType(event.target.value as HistoryType | '')}>
            <option value="">All</option>
            {(Object.keys(TYPE_LABEL) as HistoryType[]).map((key) => (
              <option key={key} value={key}>
                {TYPE_LABEL[key]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {query.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError || !query.data?.pages[0]?.items ? (
        <LoadFailed error={query.error} what="the history" onRetry={() => void query.refetch()} />
      ) : (
        <>
          <p className="text-sm">
            Charged in this selection: <span className="font-semibold tabular-nums">{formatCredits(charged ?? '0')} credits</span>
          </p>
          {mismatch && (
            <p role="alert" className="text-sm text-destructive">
              This does not match the used figure ({formatCredits(expected)} credits). Report it as a bug.
            </p>
          )}
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing in this selection.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Workspace</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead className="text-right">Provider cost</TableHead>
                  <TableHead className="text-right">Credits</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">{formatWhen(row.createdAt)}</TableCell>
                    <TableCell>{row.workspaceName ?? 'Removed workspace'}</TableCell>
                    <TableCell>
                      {TYPE_LABEL[row.type]}
                      {row.kind && <span className="block text-xs text-muted-foreground">{row.kind}</span>}
                    </TableCell>
                    <TableCell>{row.channel ?? '—'}</TableCell>
                    <TableCell>{row.model ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.type === 'charge' ? formatUsd(row.providerCostUsd) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCredits(row.credits)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {query.hasNextPage && (
            <Button type="button" variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              Load more
            </Button>
          )}
        </>
      )}
    </section>
  );
}
