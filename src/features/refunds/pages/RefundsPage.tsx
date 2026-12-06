import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatWhen } from '@/features/announcements/schedule';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { RecordRefundDialog } from '../components/RecordRefundDialog';
import { ReverseRefundDialog } from '../components/ReverseRefundDialog';
import { money } from '../form';
import { useRefunds } from '../hooks';
import type { RefundRow, RefundStatus } from '../types';

/**
 * Refund records: money that was returned to a customer outside OrmiTech, written down. There is no payment gateway, so OrmiTech never sends money and nothing
 * here does. Payments and invoices are never edited by a refund; what has been refunded is the sum of these records. A mistaken record is reversed, never deleted.
 */
export default function RefundsPage() {
  const { can } = usePermissions();
  const canWrite = can('payments.write');
  const [status, setStatus] = useState<RefundStatus | undefined>(undefined);
  const query = useRefunds(status);
  const [recording, setRecording] = useState(false);
  const [reversing, setReversing] = useState<RefundRow | null>(null);

  const first = query.data?.pages[0];
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refunds"
        description="A record of money returned to customers outside OrmiTech. OrmiTech does not send money: record a refund here after you have made it."
        showMockNotice={false}
        actions={
          canWrite &&
          first?.available && (
            <Button onClick={() => setRecording(true)}>
              <RotateCcw className="size-4" aria-hidden />
              Record a refund
            </Button>
          )
        }
      />

      {query.isError && rows.length === 0 ? (
        <ErrorState title="Couldn't load the refunds" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : query.isLoading || !first ? (
        <Skeleton className="h-80 w-full" />
      ) : !first.available ? (
        <EmptyState icon={RotateCcw} title="The refund log is not set up yet" description="Migration 0119 has not been applied, so refunds cannot be recorded yet. No payment or invoice is affected." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {first.totals.length === 0 ? (
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Refunds recorded</p>
                <p className="mt-1 text-xl font-semibold tracking-tight">None yet</p>
              </Card>
            ) : (
              first.totals.map((total) => (
                <Card key={total.currency} className="p-4">
                  <p className="text-xs text-muted-foreground">Refunded in {total.currency}</p>
                  <p className="mt-1 text-xl font-semibold tracking-tight">{money(total.recorded, total.currency)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{total.count} {total.count === 1 ? 'record' : 'records'}, reversed ones not counted</p>
                </Card>
              ))
            )}
            {first.reversedCount > 0 && (
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Reversed records</p>
                <p className="mt-1 text-xl font-semibold tracking-tight">{first.reversedCount}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Entered in error and kept for the record</p>
              </Card>
            )}
          </div>

          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Status" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={status ?? ''} onChange={(event) => setStatus((event.target.value || undefined) as RefundStatus | undefined)}>
                <option value="">All records</option>
                <option value="recorded">Recorded</option>
                <option value="reversed">Reversed</option>
              </select>
            </div>
            {rows.length === 0 ? (
              <EmptyState icon={RotateCcw} title={status ? 'No records match' : 'No refunds recorded yet'} description={canWrite && !status ? 'When you return money to a customer, record it here against the payment.' : 'Nothing to show for this filter.'} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Returned</TableHead>
                    <TableHead>Workspace</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id} className={row.status === 'reversed' ? 'text-muted-foreground' : undefined}>
                      <TableCell className="whitespace-nowrap">
                        {formatWhen(row.refundedAt)}
                        <span className="block text-xs text-muted-foreground">Recorded {formatWhen(row.recordedAt)}{row.recordedByName ? ` by ${row.recordedByName}` : ''}</span>
                      </TableCell>
                      <TableCell>{row.organizationName}</TableCell>
                      <TableCell>
                        {row.invoiceNumber ?? '—'}
                        <span className="block font-mono text-xs text-muted-foreground">{row.paymentReference ?? ''}</span>
                      </TableCell>
                      <TableCell className={`whitespace-nowrap text-right ${row.status === 'reversed' ? 'line-through' : ''}`}>{money(row.amount, row.currency)}</TableCell>
                      <TableCell>
                        <span className="font-mono text-xs">{row.externalReference}</span>
                        <span className="block max-w-xs text-xs text-muted-foreground">{row.reason}</span>
                        {row.notes && <span className="block max-w-xs text-xs text-muted-foreground">Note: {row.notes}</span>}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'recorded' ? 'success' : 'outline'}>{row.status === 'recorded' ? 'Recorded' : 'Reversed'}</Badge>
                        {row.status === 'reversed' && (
                          <span className="mt-1 block max-w-xs text-xs">
                            {row.reversedAt ? formatWhen(row.reversedAt) : ''}
                            {row.reversedByName ? ` by ${row.reversedByName}` : ''}: {row.reverseReason}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {canWrite && row.status === 'recorded' && (
                          <Button variant="outline" size="sm" onClick={() => setReversing(row)}>
                            Reverse
                          </Button>
                        )}
                      </TableCell>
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
            <p className="text-xs text-muted-foreground">A refund never changes a payment or an invoice: both stay exactly as they were issued, and the amount refunded is the sum of the recorded refunds. Records are never deleted.</p>
          </Card>
        </>
      )}

      <RecordRefundDialog open={recording} onOpenChange={setRecording} />
      <ReverseRefundDialog refund={reversing} onClose={() => setReversing(null)} />
    </div>
  );
}
