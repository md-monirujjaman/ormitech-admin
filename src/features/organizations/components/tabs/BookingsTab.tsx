import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { serviceBookingsApi, type WorkspaceServiceBooking } from '@/api/serviceBookingsApi';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Pagination } from '@/components/shared/Pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/LoadingState';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';

const STATUSES = ['requested', 'confirmed', 'done', 'cancelled'] as const;
const VARIANT = { requested: 'warning', confirmed: 'success', done: 'outline', cancelled: 'outline' } as const;

/** In the workspace's own time zone: that is the time the customer was given. */
function when(booking: WorkspaceServiceBooking): string {
  const options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
  try {
    return new Date(booking.startsAt).toLocaleString(undefined, { ...options, timeZone: booking.timezone ?? undefined });
  } catch {
    return new Date(booking.startsAt).toLocaleString(undefined, options);
  }
}

/** A workspace's service bookings. Support can confirm or cancel one; everything else is the workspace's own to change. */
export function BookingsTab({ organizationId, canWrite }: { organizationId: string; canWrite: boolean }) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [asking, setAsking] = useState<{ booking: WorkspaceServiceBooking; status: 'confirmed' | 'cancelled' } | null>(null);
  const query = useQuery({
    queryKey: ['workspace', organizationId, 'service-bookings', page, search, status],
    queryFn: () => serviceBookingsApi.bookings(organizationId, { page, search: search || undefined, status: status === 'all' ? undefined : status }),
    placeholderData: keepPreviousData,
  });
  const change = useMutation({
    mutationFn: (input: { booking: WorkspaceServiceBooking; status: 'confirmed' | 'cancelled' }) => serviceBookingsApi.setStatus(organizationId, input.booking.id, input.status),
    onSuccess: () => setAsking(null),
    onSettled: () => client.invalidateQueries({ queryKey: ['workspace', organizationId, 'service-bookings'] }),
  });
  const ask = (booking: WorkspaceServiceBooking, next: 'confirmed' | 'cancelled') => {
    change.reset();
    setAsking({ booking, status: next });
  };
  const confirming = asking?.status === 'confirmed';

  return (
    <Card>
      <div className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row">
        <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Booking number, customer, phone or service…" className="sm:max-w-xs" aria-label="Search bookings" />
        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
          <SelectTrigger className="sm:w-40" aria-label="Booking status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((value) => <SelectItem key={value} value={value} className="capitalize">{value}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {query.isError ? (
        <ErrorState title="Couldn't load bookings" description="Retry in a moment." onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <LoadingState label="Loading bookings…" />
      ) : query.data.items.length === 0 ? (
        <EmptyState title="No bookings" description={search || status !== 'all' ? 'No booking matches that.' : 'This workspace has no service bookings.'} />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Booking</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>When</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Taken by</TableHead>
                {canWrite && <TableHead className="text-right">Support</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">
                    {booking.code}
                    <div className="text-xs font-normal text-muted-foreground">{[booking.serviceName, booking.resourceName].filter(Boolean).join(' · ')}</div>
                  </TableCell>
                  <TableCell>
                    {booking.customerName ?? '—'}
                    <div className="text-xs text-muted-foreground">{booking.customerPhone ?? ''}</div>
                  </TableCell>
                  <TableCell>{when(booking)}</TableCell>
                  <TableCell>
                    <Badge variant={VARIANT[booking.status]} className="capitalize">{booking.status}</Badge>
                    {booking.holdExpired && <div className="mt-0.5 text-xs text-muted-foreground">Not answered in time</div>}
                  </TableCell>
                  <TableCell>{booking.source === 'ai' ? 'AI' : 'Team'}</TableCell>
                  {canWrite && (
                    <TableCell className="space-x-1.5 whitespace-nowrap text-right">
                      {booking.status === 'requested' && <Button size="sm" variant="outline" aria-label={`Confirm booking ${booking.code}`} onClick={() => ask(booking, 'confirmed')}>Confirm</Button>}
                      {(booking.status === 'requested' || booking.status === 'confirmed') && <Button size="sm" variant="outline" aria-label={`Cancel booking ${booking.code}`} onClick={() => ask(booking, 'cancelled')}>Cancel</Button>}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} pageSize={query.data.meta.limit} total={query.data.meta.total} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
        title={asking ? `${confirming ? 'Confirm' : 'Cancel'} booking ${asking.booking.code}?` : ''}
        description={asking ? `${asking.booking.serviceName}, ${when(asking.booking)}, for ${asking.booking.customerName ?? 'a customer'}. If this workspace messages customers about their bookings, the customer is told right away. Your name is kept in the audit log.` : ''}
        confirmLabel={confirming ? 'Confirm booking' : 'Cancel booking'}
        cancelLabel="Go back"
        destructive={!confirming}
        isPending={change.isPending}
        onConfirm={() => asking && change.mutate(asking)}
      >
        {change.isError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{apiErrorMessage(change.error, 'The booking could not be changed.')}</p>}
      </ConfirmDialog>
    </Card>
  );
}
