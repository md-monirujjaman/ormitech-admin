import { Laptop, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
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
import { describeBrowser } from '../browser';
import { useLoginHistory } from '../hooks';
import type { LoginOutcome, LoginReason } from '../types';

const OUTCOME: Record<LoginOutcome, { label: string; variant: 'success' | 'destructive' | 'warning' }> = {
  success: { label: 'Signed in', variant: 'success' },
  failure: { label: 'Failed', variant: 'destructive' },
  blocked: { label: 'Blocked', variant: 'warning' },
};

const REASON: Record<LoginReason, string> = {
  ok: '',
  invalid_credentials: 'Wrong email or password',
  account_disabled: 'The account is disabled',
  locked: 'Paused after repeated failures',
  mfa_failed: 'Wrong two-factor or recovery code',
  mfa_locked: 'Two-factor step paused after repeated failures',
};

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight">{value.toLocaleString()}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/**
 * Who tried to sign in to this panel, from where, and what came of it. Five wrong passwords for one email from one network pause that pair for 15
 * minutes, and thirty from one network pause the whole network; both show here as Blocked. Live sessions, and ending one, are on Admin Users.
 */
export default function LoginHistoryPage() {
  const [outcome, setOutcome] = useState<LoginOutcome | undefined>(undefined);
  const query = useLoginHistory(outcome);
  const first = query.data?.pages[0];
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const summary = first?.last24Hours;
  const noisy = summary !== undefined && (summary.failures > 10 || summary.blocked > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sessions & Login History"
        description="Every attempt to sign in to this panel: who, from where, and what came of it. Live sessions are on the Sessions tab."
        showMockNotice={false}
        actions={
          <Button asChild variant="outline">
            <Link to={ROUTES.adminSessions}>
              <Laptop className="size-4" aria-hidden />
              Active sessions
            </Link>
          </Button>
        }
      />

      {query.isError && rows.length === 0 ? (
        <ErrorState title="Couldn't load the sign-in history" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : query.isLoading || !first ? (
        <Skeleton className="h-96 w-full" />
      ) : !first.available ? (
        <EmptyState icon={Laptop} title="The sign-in log is not set up yet" description="Migration 0118 has not been applied, so sign-ins are not being recorded yet. Sign-in itself works." />
      ) : (
        <>
          {noisy && (
            <div role="alert" className="flex items-start gap-3 rounded-lg border border-warning/50 bg-warning/10 p-4 text-sm">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <p>
                {summary.failures} failed and {summary.blocked} blocked attempts in the last 24 hours, from {summary.failingAddresses} {summary.failingAddresses === 1 ? 'address' : 'addresses'}. If you do not recognise them, someone may be guessing passwords.
              </p>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Signed in (24 hours)" value={summary!.successes} />
            <Stat label="Failed attempts (24 hours)" value={summary!.failures} />
            <Stat label="Blocked attempts (24 hours)" value={summary!.blocked} hint="Refused during a pause after repeated failures" />
            <Stat label="Addresses that failed or were blocked" value={summary!.failingAddresses} />
          </div>

          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Outcome" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={outcome ?? ''} onChange={(event) => setOutcome((event.target.value || undefined) as LoginOutcome | undefined)}>
                <option value="">All attempts</option>
                <option value="success">Signed in</option>
                <option value="failure">Failed</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            {rows.length === 0 ? (
              <EmptyState icon={Laptop} title="No attempts match" description="Nothing has been recorded for this filter." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Who</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Browser</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">{formatWhen(row.at)}</TableCell>
                      <TableCell>
                        {row.adminName ? (
                          <>
                            {row.adminName}
                            <span className="block text-xs text-muted-foreground">{row.adminEmail}</span>
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-xs">{row.emailMasked}</span>
                            <span className="block text-xs text-muted-foreground">Not an administrator, or paused before it was checked</span>
                          </>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={OUTCOME[row.outcome].variant}>{OUTCOME[row.outcome].label}</Badge>
                        {REASON[row.reason] && <span className="block text-xs text-muted-foreground">{REASON[row.reason]}</span>}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{row.ipAddress ?? '—'}</TableCell>
                      <TableCell title={row.userAgent ?? undefined}>{describeBrowser(row.userAgent)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {query.hasNextPage && (
              <div className="flex justify-end">
                <Button variant="outline" size="sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                  {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            )}
            {query.isError && <p className="text-xs text-destructive">{apiErrorMessage(query.error, 'The next page could not be loaded.')}</p>}
          </Card>
        </>
      )}
    </div>
  );
}
