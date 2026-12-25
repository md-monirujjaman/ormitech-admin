import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { serviceBookingsApi } from '@/api/serviceBookingsApi';
import { Pagination } from '@/components/shared/Pagination';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/ui/LoadingState';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const number = new Intl.NumberFormat();

/** What a workspace offers and what it is booked on. Read only: the workspace changes its own services. */
export function ServicesTab({ organizationId }: { organizationId: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['workspace', organizationId, 'services', page, search],
    queryFn: () => serviceBookingsApi.services(organizationId, { page, search: search || undefined }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <Card>
        <div className="border-b border-border p-4">
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Service name…" className="sm:max-w-xs" aria-label="Search services" />
        </div>
        {query.isError ? (
          <ErrorState title="Couldn't load services" description="Retry in a moment." onRetry={() => query.refetch()} />
        ) : !query.data ? (
          <LoadingState label="Loading services…" />
        ) : query.data.items.length === 0 ? (
          <EmptyState title="No services" description={search ? 'No service matches that search.' : 'This workspace has not added any service.'} />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead>Booked on</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Bookings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell className="font-medium">
                      {service.name}
                      <div className="text-xs font-normal text-muted-foreground">{[service.category, service.durationMinutes ? `${service.durationMinutes} min` : null].filter(Boolean).join(' · ')}</div>
                    </TableCell>
                    <TableCell><Badge variant="outline" className="capitalize">{service.status}</Badge></TableCell>
                    <TableCell className="text-right tabular-nums">
                      {service.price === null ? '—' : `${number.format(service.price)} ${service.currency}`}
                      {service.price !== null && service.priceUnit !== 'fixed' && <div className="text-xs text-muted-foreground">{service.priceUnit.replace(/_/g, ' ')}</div>}
                    </TableCell>
                    <TableCell>{service.resourceName ?? '—'}</TableCell>
                    <TableCell>{service.branch ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{number.format(service.bookings)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={page} pageSize={query.data.meta.limit} total={query.data.meta.total} onPageChange={setPage} />
          </>
        )}
      </Card>

      {query.data && query.data.resources.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Staff, rooms and tables ({query.data.resources.length})</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {query.data.resources.map((resource) => (
              <div key={resource.id} className="flex items-center justify-between text-sm">
                <span>{resource.name} <span className="text-muted-foreground">· {resource.kind}</span></span>
                <span className="text-muted-foreground">{resource.capacity === null ? 'No capacity set' : `${number.format(resource.capacity)} at a time`}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
