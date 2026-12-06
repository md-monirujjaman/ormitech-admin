import { Gauge } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { DailyChart } from '../components/DailyChart';
import { FilterBar } from '../components/FilterBar';
import { amount, compact, kindLabel, paramsFromState, stateFromParams, usageFilters, type FilterState } from '../filters';
import { useUsageOverview } from '../hooks';

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/**
 * AI usage across every workspace: requests, tokens, what the provider reported they cost, and what failed. It is the platform view. What each
 * user was charged in credits, and the rules behind it, are in the Credit System; request-level detail is in AI Logs.
 */
export default function UsageCostsPage() {
  const [params, setParams] = useSearchParams();
  const state = stateFromParams(params);
  // Pinned when a filter changes, so a re-render does not move the end of the range and refetch.
  const [now, setNow] = useState(() => Date.now());
  const { range, organizationId, model, kind } = state;
  const filters = useMemo(() => usageFilters({ range, organizationId, model, kind }, now), [range, organizationId, model, kind, now]);
  const query = useUsageOverview(filters);
  const data = query.data;

  const change = (next: FilterState) => {
    setNow(Date.now());
    setParams(paramsFromState(next), { replace: true });
  };
  const organizationName = data?.byOrganization.find((row) => row.organizationId === state.organizationId)?.name;
  const logsLink = (extra: Record<string, string> = {}) => `${ROUTES.aiLogs}?${new URLSearchParams({ ...paramsFromState(state), ...extra }).toString()}`;
  const cost = data?.totals.costs.map((item) => `${amount(item.amount)}`).join(' + ') ?? '';
  const costUnit = data?.totals.costs.map((item) => item.unit.replace(/_/g, ' ')).join(', ');

  return (
    <div className="space-y-6">
      <PageHeader title="AI Usage & Costs" description="AI requests, tokens and the cost the provider reported, across every workspace. What each user is charged in credits is in the Credit System." showMockNotice={false} />
      <FilterBar state={state} onChange={change} organizationName={organizationName} />

      {query.isError && !data ? (
        <ErrorState title="Couldn't load AI usage" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : data.totals.requests === 0 && data.totals.failedAttempts === 0 ? (
        <EmptyState icon={Gauge} title="No AI activity in this range" description="Nothing was recorded for these filters. Try a longer range or clear a filter." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="AI requests" value={data.totals.requests.toLocaleString()} hint={`${compact(data.totals.totalTokens)} tokens (${compact(data.totals.promptTokens)} in, ${compact(data.totals.completionTokens)} out)`} />
            <Stat label="Cost reported by the provider" value={cost || '—'} hint={costUnit ? `${costUnit}, not converted to a currency` : 'No cost reported in this range'} />
            <Stat
              label="Cost not known yet"
              value={data.totals.pendingCostRequests.toLocaleString()}
              hint="Answered, but the provider did not report a cost; it is not estimated"
            />
            <Stat label="Failed provider calls" value={<Link className="underline-offset-2 hover:underline" to={logsLink({ status: 'failed' })}>{data.totals.failedAttempts.toLocaleString()}</Link>} hint="Timeouts, network errors and refusals" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Credits charged" value={amount(data.totals.creditsCharged)} hint="Taken from users' wallets for these requests" />
            <Stat label="Credits measured but not charged" value={amount(data.totals.creditsShadow)} hint="Calculated in shadow mode only" />
          </div>
          <p className="-mt-3 text-xs text-muted-foreground">
            Credit amounts and rules are managed in the <Link className="underline" to={ROUTES.aiCreditSystem}>Credit System</Link>.
          </p>

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Requests per day (UTC)</h3>
            <DailyChart data={data.byDay} />
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold">By model</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Failed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.byModel.map((row) => (
                    <TableRow key={`${row.provider}/${row.model}`}>
                      <TableCell className="font-mono text-xs">{row.model}</TableCell>
                      <TableCell className="text-right">{row.requests.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{compact(row.tokens)}</TableCell>
                      <TableCell className="text-right">{amount(row.cost)}</TableCell>
                      <TableCell className="text-right">{row.failed ? <Link className="text-destructive underline-offset-2 hover:underline" to={logsLink({ model: row.model, status: 'failed' })}>{row.failed}</Link> : 0}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>

            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold">By workspace</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Workspace</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.byOrganization.map((row) => (
                    <TableRow key={row.organizationId}>
                      <TableCell>
                        <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => change({ ...state, organizationId: row.organizationId })}>
                          {row.name}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">{row.requests.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{compact(row.tokens)}</TableCell>
                      <TableCell className="text-right">{amount(row.cost)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="text-xs text-muted-foreground">The top 15 workspaces by cost. Click one to filter the whole page to it.</p>
            </Card>
          </div>

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">By kind of request</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kind</TableHead>
                  <TableHead className="text-right">Requests</TableHead>
                  <TableHead className="text-right">Tokens</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.byKind.map((row) => (
                  <TableRow key={row.kind}>
                    <TableCell>{kindLabel(row.kind)}</TableCell>
                    <TableCell className="text-right">{row.requests.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{compact(row.tokens)}</TableCell>
                    <TableCell className="text-right">{amount(row.cost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">
              Costs in the tables add up only the provider's reported cost in {data.costUnit.replace(/_/g, ' ')}. <Link className="underline" to={logsLink()}>See the requests behind these numbers</Link>.
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
