import { ReceiptText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatWhen } from '@/features/announcements/schedule';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { PAGE_SIZE, usePlanPurchases, type PurchaseList, type PurchaseType } from '../api';

const TEXT: Record<PurchaseList, { title: string; description: string; empty: string }> = {
  new: {
    title: 'New Purchase Billing',
    description: 'Plans bought for the first time, and moves to another plan. Renewals of the same plan are on their own page.',
    empty: 'No plan has been bought yet.',
  },
  renew: { title: 'Renew Billing', description: 'Payments that renewed the plan the customer was already on.', empty: 'No plan has been renewed yet.' },
};
const TYPE_LABEL: Record<PurchaseType, string> = { new: 'New', upgrade: 'Upgrade', downgrade: 'Downgrade', renew: 'Renew' };

export default function PlanPurchasesPage({ list }: { list: PurchaseList }) {
  const [page, setPage] = useState(1);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const query = usePlanPurchases(list, page, search);
  const text = TEXT[list];
  const data = query.data;

  return (
    <div className="space-y-6">
      <PageHeader title={text.title} description={text.description} showMockNotice={false} />
      {query.isError ? (
        <ErrorState title="Couldn't load the payments" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <>
          {data.totals.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {data.totals.map((total) => (
                <Card key={total.currency}>
                  <CardHeader className="pb-2">
                    <CardTitle>Total received ({total.currency})</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-2xl font-semibold tracking-tight text-foreground">{total.amount}</p>
                    <p className="text-xs text-muted-foreground">{total.count === 1 ? '1 payment' : `${total.count} payments`}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <Input aria-label="Search by workspace" placeholder="Search by workspace" className="max-w-sm" value={typed} onChange={(event) => setTyped(event.target.value)} />
          {data.items.length === 0 ? (
            <EmptyState icon={ReceiptText} title={search ? 'No payment matches' : text.empty} />
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Workspace</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Paid with</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.paidAt ? formatWhen(row.paidAt) : '—'}</TableCell>
                      <TableCell>
                        <Link className="hover:underline" to={`${ROUTES.organizations}/${row.organizationId}`}>
                          {row.organizationName ?? row.organizationId}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{TYPE_LABEL[row.type]}</Badge>
                      </TableCell>
                      <TableCell>
                        {row.planName}
                        {row.billingInterval && !row.planName.includes(`(${row.billingInterval})`) ? ` (${row.billingInterval})` : ''}
                      </TableCell>
                      <TableCell className="text-right">
                        {row.amount} {row.currency}
                      </TableCell>
                      <TableCell>{row.provider ?? '—'}</TableCell>
                      <TableCell>{row.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={data.page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
            </Card>
          )}
        </>
      )}
    </div>
  );
}
