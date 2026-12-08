import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { GrantAddonDialog, type GrantTarget } from '../components/GrantAddonDialog';
import { useAddonCatalog, useAddonRequests, useAnswerRequest } from '../hooks';
import type { AddonRequest, RequestStatus } from '../types';

const STATUSES: Array<{ value: RequestStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'granted', label: 'Granted' },
  { value: 'dismissed', label: 'Dismissed' },
];

const formatWhen = (value: string | null) => (value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');

/** What customers asked for with the Request button. Granting opens the add-on grant; dismissing just closes the request. */
export default function AddonRequestsPage() {
  const { can } = usePermissions();
  const canWrite = can('addons.write');
  const [status, setStatus] = useState<RequestStatus>('open');
  const query = useAddonRequests(status);
  const catalog = useAddonCatalog();
  const answer = useAnswerRequest();
  const [granting, setGranting] = useState<AddonRequest | null>(null);
  const [dismissing, setDismissing] = useState<AddonRequest | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const items = query.data?.items;

  const entry = granting ? catalog.data?.items.find((item) => item.key === granting.addonKey) : undefined;
  const target: GrantTarget | null = granting && entry ? { key: entry.key, name: entry.name, kind: entry.kind, targetKey: entry.targetKey, unitAmount: entry.unitAmount } : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Add-on requests" description="What customers asked for with the Request button. Payments are not live, so you grant it here." showMockNotice={false} />
      {message && (
        <p role="status" className="rounded-md border border-success/40 bg-success/10 p-3 text-sm">
          {message}
        </p>
      )}
      <div className="flex gap-2" role="group" aria-label="Show requests">
        {STATUSES.map((option) => (
          <Button key={option.value} type="button" size="sm" variant={status === option.value ? 'default' : 'outline'} aria-pressed={status === option.value} onClick={() => setStatus(option.value)}>
            {option.label}
          </Button>
        ))}
      </div>

      {query.isError && !items ? (
        <ErrorState title="Couldn't load the requests" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !items ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <EmptyState icon={Inbox} title="No requests" description={status === 'open' ? 'Nobody is waiting for an add-on.' : 'Nothing here.'} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Who</TableHead>
                <TableHead>Add-on</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Asked</TableHead>
                <TableHead>{status === 'open' ? '' : 'Answered'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    <Link to={`${ROUTES.users}/${request.userId}`} className="font-medium hover:underline">
                      {request.userName}
                    </Link>
                    <p className="text-xs text-muted-foreground">{request.userEmail}</p>
                    {request.organizationName && <p className="text-xs text-muted-foreground">from {request.organizationName}</p>}
                  </TableCell>
                  <TableCell>{request.addonName}</TableCell>
                  <TableCell className="max-w-xs text-muted-foreground">{request.note ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatWhen(request.createdAt)}</TableCell>
                  <TableCell className="space-x-2 whitespace-nowrap text-right">
                    {request.status === 'open' ? (
                      canWrite && (
                        <>
                          <Button type="button" size="sm" aria-label={`Grant ${request.addonName} to ${request.userName}`} onClick={() => setGranting(request)}>
                            Grant
                          </Button>
                          <Button type="button" size="sm" variant="outline" aria-label={`Dismiss ${request.addonName} for ${request.userName}`} onClick={() => { answer.reset(); setDismissing(request); }}>
                            Dismiss
                          </Button>
                        </>
                      )
                    ) : (
                      <span className="text-muted-foreground">
                        <Badge variant="secondary" className="mr-2">{request.status}</Badge>
                        {formatWhen(request.handledAt)}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {granting && !target && !catalog.isLoading && (
        <ConfirmDialog
          open
          onOpenChange={() => setGranting(null)}
          title="This add-on is no longer in the catalogue"
          description="It was removed, so it cannot be granted. Dismiss the request instead."
          confirmLabel="Close"
          onConfirm={() => setGranting(null)}
        />
      )}

      <GrantAddonDialog
        userId={granting?.userId ?? ''}
        userName={granting?.userName ?? ''}
        addon={target}
        initialReason="Requested by the customer"
        onClose={() => setGranting(null)}
        onGranted={(addon) => {
          // The API closes the user's open request for the add-on when it is granted.
          setMessage(`“${addon.name}” was granted to ${granting?.userName ?? 'the user'}, and the request is closed.`);
          setGranting(null);
        }}
      />

      {dismissing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || answer.isPending ? undefined : setDismissing(null))}
          title={`Dismiss the request for ${dismissing.addonName}?`}
          description={`${dismissing.userName} is not given the add-on. The request moves to Dismissed.`}
          confirmLabel="Dismiss"
          isPending={answer.isPending}
          onConfirm={() =>
            answer.mutate(
              { id: dismissing.id, status: 'dismissed' },
              {
                onSuccess: () => {
                  setMessage('The request was dismissed.');
                  setDismissing(null);
                },
              },
            )
          }
        >
          {answer.error ? <p role="alert" className="text-xs text-destructive">{apiErrorMessage(answer.error, 'The request could not be dismissed.')}</p> : null}
        </ConfirmDialog>
      )}
    </div>
  );
}
