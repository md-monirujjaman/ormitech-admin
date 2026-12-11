import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatWhen } from '@/features/announcements/schedule';
import { apiErrorMessage } from '@/lib/apiError';
import { useCancelDeletion, useRetryPurge, useWorkspaceDeletion, useWorkspaceDeletions } from '../hooks';
import type { DeletionFilter, DeletionState } from '../types';

const STATE: Record<DeletionState, { label: string; variant: 'secondary' | 'warning' | 'destructive' | 'success' }> = {
  scheduled: { label: 'Waiting (grace period)', variant: 'secondary' },
  due: { label: 'Due, not purged yet', variant: 'warning' },
  purging: { label: 'Purging now', variant: 'warning' },
  failed: { label: 'Purge failed', variant: 'destructive' },
  purged: { label: 'Purged', variant: 'success' },
};

const FILTERS: Array<{ id: DeletionFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'scheduled', label: 'Waiting' },
  { id: 'failed', label: 'Failed' },
  { id: 'purged', label: 'Purged' },
];

/**
 * The 30-day workspace deletion lifecycle: who is waiting, whose purge failed and why, and what has been erased. Customer content is never shown here:
 * only ids, dates, counts and a short failure reason. Cancelling at the owner's request, and re-running a failed purge, are written to the audit log.
 * Financial records are retained by design and are not part of a purge.
 */
export default function WorkspaceDeletionsPage() {
  const [filter, setFilter] = useState<DeletionFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; kind: 'cancel' | 'retry' } | null>(null);
  const list = useWorkspaceDeletions(filter);
  const detail = useWorkspaceDeletion(openId);
  const cancel = useCancelDeletion();
  const retry = useRetryPurge();
  const items = list.data?.items ?? [];

  async function run() {
    if (!confirm) return;
    try {
      if (confirm.kind === 'cancel') await cancel.mutateAsync(confirm.id);
      else await retry.mutateAsync(confirm.id);
      setConfirm(null);
    } catch {
      // The error is shown in the dialog from the mutation state.
    }
  }
  const mutationError = confirm?.kind === 'cancel' ? cancel.error : retry.error;

  return (
    <div className="space-y-6">
      <PageHeader title="Workspace deletions" description="Workspaces waiting out their 30-day deletion period, purges that failed, and what has been erased." showMockNotice={false} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
        {FILTERS.map((item) => (
          <Button key={item.id} variant={filter === item.id ? 'default' : 'outline'} size="sm" onClick={() => setFilter(item.id)} aria-pressed={filter === item.id}>
            {item.label}
          </Button>
        ))}
      </div>

      {list.isError ? (
        <ErrorState title="Couldn't load the deletions" description={apiErrorMessage(list.error, 'The OrmiTech API refused the request.')} onRetry={() => list.refetch()} />
      ) : list.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : items.length === 0 ? (
        <EmptyState icon={Trash2} title="Nothing here" description="No workspace is scheduled for deletion, or has been purged, under this filter." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workspace</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Scheduled for</TableHead>
                <TableHead>Days left</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <button type="button" className="text-left font-medium underline-offset-2 hover:underline" onClick={() => setOpenId(row.id)}>
                      {row.name ?? 'Deleted workspace'}
                    </button>
                    <p className="font-mono text-xs text-muted-foreground">{row.id}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATE[row.state].variant}>{STATE[row.state].label}</Badge>
                    {row.state === 'failed' && row.lastError && <p className="mt-1 max-w-xs truncate text-xs text-destructive" title={row.lastError}>{row.lastStep ? `${row.lastStep}: ` : ''}{row.lastError}</p>}
                  </TableCell>
                  <TableCell>{row.requestedAt ? formatWhen(row.requestedAt) : '—'}</TableCell>
                  <TableCell>{row.scheduledAt ? formatWhen(row.scheduledAt) : '—'}</TableCell>
                  <TableCell>{row.daysRemaining ?? '—'}</TableCell>
                  <TableCell>{row.attempts}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    {row.state === 'scheduled' && (
                      <Button size="sm" variant="outline" onClick={() => setConfirm({ id: row.id, kind: 'cancel' })}>
                        Cancel deletion
                      </Button>
                    )}
                    {(row.state === 'failed' || row.state === 'due') && (
                      <Button size="sm" variant="outline" onClick={() => setConfirm({ id: row.id, kind: 'retry' })}>
                        Run purge now
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={openId !== null} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail.data?.name ?? 'Deleted workspace'}</DialogTitle>
            <DialogDescription>Lifecycle history. Counts and steps only, never customer content.</DialogDescription>
          </DialogHeader>
          {detail.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : detail.isError ? (
            <p role="alert" className="text-sm text-destructive">{apiErrorMessage(detail.error, 'Could not load this workspace.')}</p>
          ) : (
            <ol className="max-h-80 space-y-2 overflow-y-auto text-sm">
              {detail.data?.events.length === 0 && <li className="text-muted-foreground">No events recorded.</li>}
              {detail.data?.events.map((event) => (
                <li key={event.id} className="rounded-md border p-2">
                  <span className="font-medium">{event.event.replaceAll('_', ' ')}</span> <span className="text-muted-foreground">by {event.actor} · {formatWhen(event.at)}</span>
                  {event.detail && Object.keys(event.detail).length > 0 && <pre className="mt-1 overflow-x-auto text-xs text-muted-foreground">{JSON.stringify(event.detail)}</pre>}
                </li>
              ))}
            </ol>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm?.kind === 'cancel' ? 'Cancel this deletion?' : 'Run the purge now?'}</DialogTitle>
            <DialogDescription>
              {confirm?.kind === 'cancel'
                ? "Use this only at the owner's request. The workspace reopens exactly as it was. It is refused once the 30 days have ended."
                : "Permanently erases the workspace's data now. Financial records are retained. This cannot be undone."}
            </DialogDescription>
          </DialogHeader>
          {mutationError && <p role="alert" className="text-sm text-destructive">{apiErrorMessage(mutationError, 'That did not work.')}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Back
            </Button>
            <Button variant={confirm?.kind === 'retry' ? 'destructive' : 'default'} disabled={cancel.isPending || retry.isPending} onClick={run}>
              {confirm?.kind === 'cancel' ? 'Cancel deletion' : 'Run purge'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
