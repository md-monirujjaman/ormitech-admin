import { ChevronDown, ChevronRight, ScrollText } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatWhen } from '@/features/announcements/schedule';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { FilterBar } from '../components/FilterBar';
import { amount, compact, kindLabel, logFilters, paramsFromState, stateFromParams, type FilterState } from '../filters';
import { useAiLogs } from '../hooks';
import type { AiLogRow, LogStatus } from '../types';

const STATUS: Record<LogStatus, { label: string; variant: 'success' | 'warning' | 'destructive' }> = {
  ok: { label: 'Answered', variant: 'success' },
  cost_pending: { label: 'Cost pending', variant: 'warning' },
  failed: { label: 'Failed', variant: 'destructive' },
};

const OUTCOME: Record<string, string> = { timeout: 'Timed out', network_error: 'Network error', http_error: 'Provider refused' };

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-all font-mono text-xs">{value || '—'}</dd>
    </div>
  );
}

function Row({ row, open, onToggle }: { row: AiLogRow; open: boolean; onToggle: () => void }) {
  const status = STATUS[row.status];
  return (
    <Fragment>
      <TableRow className="cursor-pointer" onClick={onToggle}>
        <TableCell className="w-6">
          <button type="button" aria-label={open ? 'Hide details' : 'Show details'} aria-expanded={open} onClick={(event) => { event.stopPropagation(); onToggle(); }}>
            {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
          </button>
        </TableCell>
        <TableCell className="whitespace-nowrap">{formatWhen(row.at)}</TableCell>
        <TableCell>
          <Badge variant={status.variant}>{status.label}</Badge>
        </TableCell>
        <TableCell>{row.organizationName}</TableCell>
        <TableCell>{kindLabel(row.kind)}</TableCell>
        <TableCell className="font-mono text-xs">{row.model}</TableCell>
        <TableCell className="text-right">{row.status === 'failed' ? '—' : compact((row.promptTokens ?? 0) + (row.completionTokens ?? 0))}</TableCell>
        <TableCell className="text-right">{row.status === 'failed' ? '—' : amount(row.cost)}</TableCell>
        <TableCell className="text-right">{row.durationMs === null ? '—' : `${(row.durationMs / 1000).toFixed(1)} s`}</TableCell>
      </TableRow>
      {open && (
        <TableRow>
          <TableCell />
          <TableCell colSpan={8}>
            <dl className="grid gap-3 py-2 sm:grid-cols-2 lg:grid-cols-3">
              {row.status === 'failed' && (
                <>
                  <Detail label="What happened" value={row.failureOutcome ? OUTCOME[row.failureOutcome] : null} />
                  <Detail label="HTTP status" value={row.httpStatus} />
                  <Detail label="Provider error" value={[row.errorCode, row.errorType].filter(Boolean).join(' / ')} />
                </>
              )}
              {row.status === 'cost_pending' && <Detail label="Why the cost is not known" value={row.costReason} />}
              {row.status !== 'failed' && <Detail label="Tokens (in / out)" value={`${row.promptTokens ?? '—'} / ${row.completionTokens ?? '—'}`} />}
              {row.costUnit && <Detail label="Cost unit" value={row.costUnit} />}
              <Detail label="Provider" value={row.provider} />
              <Detail label="Model slot" value={row.modelRole} />
              <Detail label="Endpoint" value={row.endpoint} />
              <Detail label="Generation id" value={row.generationId} />
              <Detail label="Turn id" value={row.turnId} />
              <Detail
                label="Conversation"
                value={row.conversationId ? <Link className="underline" to={`${ROUTES.conversations}/${row.organizationId}/${row.conversationId}`}>Open the conversation</Link> : null}
              />
            </dl>
            <p className="text-xs text-muted-foreground">This log holds identifiers, counts and codes only. It never holds message text.</p>
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}

/**
 * One row per AI request and per failed provider call, newest first, across every workspace. Identifiers, counts, costs and codes only: no message text,
 * no prompt and no provider payload. Open a row for the codes and the ids needed to look a request up; the conversation link goes to the existing
 * read-only conversation viewer.
 */
export default function AiLogsPage() {
  const [params, setParams] = useSearchParams();
  const state = stateFromParams(params);
  const [now, setNow] = useState(() => Date.now());
  const { range, organizationId, model, kind, status } = state;
  const filters = useMemo(() => logFilters({ range, organizationId, model, kind, status }, now), [range, organizationId, model, kind, status, now]);
  const query = useAiLogs(filters);
  const [open, setOpen] = useState<string | null>(null);

  const change = (next: FilterState) => {
    setNow(Date.now());
    setOpen(null);
    setParams(paramsFromState(next), { replace: true });
  };
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const organizationName = rows.find((row) => row.organizationId === state.organizationId)?.organizationName;

  return (
    <div className="space-y-6">
      <PageHeader title="AI Logs" description="Every AI request and failed provider call, newest first. Identifiers, counts and codes only, never message text." showMockNotice={false} />
      <FilterBar state={state} onChange={change} organizationName={organizationName} withStatus />

      {query.isError && rows.length === 0 ? (
        <ErrorState title="Couldn't load the AI logs" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : rows.length === 0 ? (
        <EmptyState icon={ScrollText} title="No AI requests match" description="Nothing was recorded for these filters. Try a longer range or clear a filter." />
      ) : (
        <Card className="space-y-3 p-5">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead />
                <TableHead>When</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead>Model</TableHead>
                <TableHead className="text-right">Tokens</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Took</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <Row key={`${row.status === 'failed' ? 'f' : 'r'}-${row.id}`} row={row} open={open === row.id} onToggle={() => setOpen(open === row.id ? null : row.id)} />
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {rows.length} shown. Costs are in the provider's own unit. <Link className="underline" to={`${ROUTES.aiUsageCosts}?${new URLSearchParams(paramsFromState(state)).toString()}`}>Totals for these filters</Link>.
            </p>
            {query.hasNextPage && (
              <Button variant="outline" size="sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            )}
          </div>
          {query.isError && <p className="text-xs text-destructive">{apiErrorMessage(query.error, 'The next page could not be loaded.')}</p>}
        </Card>
      )}
    </div>
  );
}
