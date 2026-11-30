import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, ShoppingBag } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { platformOrdersApi } from '../api';

const NUMBER = new Intl.NumberFormat();
const formatDate = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const money = (value: number, currency: string) => `${currency} ${NUMBER.format(value)}`;

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'secondary' | 'outline'> = {
  delivered: 'success',
  completed: 'success',
  confirmed: 'outline',
  pending: 'warning',
  cancelled: 'destructive',
  canceled: 'destructive',
};

/**
 * Every order across every workspace, newest first. Read-only: an order is changed by the workspace that owns it. Each order links to its
 * organization. Reading this list is recorded in the audit trail, like every other read of customer data.
 */
export default function OrdersPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);

  // The list is searched on the server, so typing must not send a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params = { page, search: debounced || undefined, status };
  const query = useQuery({ queryKey: ['platform-orders', params], queryFn: () => platformOrdersApi.list(params), placeholderData: keepPreviousData, staleTime: 0 });
  const data = query.data;
  const platformTotal = data?.statusCounts.reduce((sum, row) => sum + row.count, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Platform Orders" description="Every order across every workspace. Read-only: an order is changed in the workspace that owns it." showMockNotice={false} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-8" placeholder="Order number, customer, phone or workspace" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search orders" />
        </div>
      </div>

      {data && data.statusCounts.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          <StatusChip label="All" count={platformTotal} active={status === undefined} onClick={() => { setStatus(undefined); setPage(1); }} />
          {data.statusCounts.map((row) => (
            <StatusChip key={row.status} label={row.status} count={row.count} active={status === row.status} onClick={() => { setStatus(row.status); setPage(1); }} />
          ))}
        </div>
      )}

      {query.isError && !data ? (
        <ErrorState title="Couldn't load orders" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders found" description={debounced || status ? 'No order matches this search.' : 'No workspace has an order yet.'} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Placed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <p className="whitespace-nowrap font-medium text-foreground">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">{order.itemCount} item{order.itemCount === 1 ? '' : 's'}</p>
                  </TableCell>
                  <TableCell>
                    <Link to={`${ROUTES.organizations}/${order.organizationId}`} className="text-foreground hover:text-primary hover:underline">
                      {order.organizationName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <p className="truncate text-foreground">{order.customerName}</p>
                    {order.customerPhone && <p className="text-xs text-muted-foreground">{order.customerPhone}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[order.status] ?? 'secondary'}>{order.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={order.paymentStatus === 'paid' ? 'success' : 'secondary'}>{order.paymentStatus}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{money(order.total, order.currency)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={data.meta.page} pageSize={data.meta.limit} total={data.meta.total} onPageChange={setPage} />
        </Card>
      )}
    </div>
  );
}

function StatusChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors',
        active ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground',
      )}
    >
      {label}
      <span className="tabular-nums opacity-70">{NUMBER.format(count)}</span>
    </button>
  );
}
