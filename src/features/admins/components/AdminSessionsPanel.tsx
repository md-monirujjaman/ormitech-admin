import { useState } from 'react';
import { Laptop, LogOut } from 'lucide-react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import type { AdminSession } from '../adminsApi';
import { describeDevice } from '../device';
import { useAdminSessions, useEndAdminSession } from '../hooks';

const formatDate = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Who is signed in to this panel right now, on which device, with a way to end any session but your own. Ending one refuses that device
 * at its next refresh; an access token it already holds lives until it expires. Enforced by the API, which also refuses your own session.
 */
export function AdminSessionsPanel() {
  const query = useAdminSessions();
  const endSession = useEndAdminSession();
  const [ending, setEnding] = useState<AdminSession | null>(null);

  const confirmEnd = async () => {
    if (!ending) return;
    try {
      await endSession.mutateAsync(ending.id);
      setEnding(null);
    } catch {
      // Left open, with the API's reason shown inside the dialog.
    }
  };

  if (query.isError && !query.data) {
    return <ErrorState title="Couldn't load sessions" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />;
  }
  if (!query.data) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (query.data.length === 0) {
    return <EmptyState icon={Laptop} title="No active sessions" description="Nobody is signed in." />;
  }

  return (
    <>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Administrator</TableHead>
              <TableHead>Device</TableHead>
              <TableHead>IP address</TableHead>
              <TableHead>Signed in</TableHead>
              <TableHead>Last seen</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.map((session) => (
              <TableRow key={session.id}>
                <TableCell>
                  <p className="truncate font-medium text-foreground">{session.adminName}</p>
                  <p className="truncate text-xs text-muted-foreground">{session.adminEmail}</p>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <span className="inline-flex items-center gap-2">
                    {describeDevice(session.userAgent)}
                    {session.current && <Badge variant="default">This session</Badge>}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">{session.ipAddress ?? '—'}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(session.createdAt)}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(session.lastSeenAt)}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={session.current}
                    title={session.current ? 'This is the session you are using. Sign out from the profile menu.' : undefined}
                    onClick={() => {
                      endSession.reset();
                      setEnding(session);
                    }}
                  >
                    <LogOut className="size-4" aria-hidden />
                    End session
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <ConfirmDialog
        open={ending !== null}
        onOpenChange={(open) => {
          if (!open) setEnding(null);
        }}
        title="End session"
        description={ending ? `${ending.adminName} will be signed out of ${describeDevice(ending.userAgent)} and must sign in again there.` : ''}
        confirmLabel="End session"
        destructive
        isPending={endSession.isPending}
        onConfirm={confirmEnd}
      >
        {endSession.error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{apiErrorMessage(endSession.error, 'The OrmiTech API refused the request.')}</p>}
      </ConfirmDialog>
    </>
  );
}
