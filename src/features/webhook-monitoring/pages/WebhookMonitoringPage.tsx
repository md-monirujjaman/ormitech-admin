import { Webhook } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatWhen } from '@/features/announcements/schedule';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { CHANNEL_LABEL, describeAttempts, formatMs, KIND_LABEL, reasonOf, STATUS } from '../format';
import { useWebhookMonitoring } from '../hooks';
import type { EventStatus, WebhookFilters } from '../types';

const SELECT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

function Stat({ label, value, hint, tone }: { label: string; value: number; hint?: string; tone?: 'warn' | 'bad' }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold tracking-tight ${tone === 'bad' ? 'text-destructive' : tone === 'warn' ? 'text-warning' : ''}`}>{value.toLocaleString()}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/**
 * What Meta has delivered to the webhook: each event with its channel, kind, outcome and timing, and a daily count of what was turned away. Events are kept for
 * seven days, and only identifiers and timings are kept: never a message, a sender or a payload. Outbound webhooks to customers are a different feature and are not here.
 */
export default function WebhookMonitoringPage() {
  const [filters, setFilters] = useState<WebhookFilters>({});
  const query = useWebhookMonitoring(filters);
  const data = query.data;
  const set = (patch: Partial<WebhookFilters>) => setFilters((current) => ({ ...current, ...patch }));
  const today = data?.days[data.days.length - 1];
  const rejected = data?.days.reduce((sum, day) => sum + day.rejectedSignature, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Inbound Webhooks" description="What Meta has delivered to this platform (Messenger, Instagram, WhatsApp) and what became of each event." showMockNotice={false} />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
        <select aria-label="Channel" className={SELECT} value={filters.channel ?? ''} onChange={(event) => set({ channel: (event.target.value || undefined) as WebhookFilters['channel'] })}>
          <option value="">All channels</option>
          {Object.entries(CHANNEL_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select aria-label="Event kind" className={SELECT} value={filters.kind ?? ''} onChange={(event) => set({ kind: (event.target.value || undefined) as WebhookFilters['kind'] })}>
          <option value="">All kinds</option>
          {Object.entries(KIND_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select aria-label="Status" className={SELECT} value={filters.status ?? ''} onChange={(event) => set({ status: (event.target.value || undefined) as EventStatus | undefined })}>
          <option value="">Any status</option>
          {(Object.keys(STATUS) as EventStatus[]).map((value) => (
            <option key={value} value={value}>
              {STATUS[value].label}
            </option>
          ))}
        </select>
      </div>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load webhook monitoring" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : !data.collecting ? (
        <EmptyState icon={Webhook} title="Webhook events are not being recorded" description="Recording needs Redis, which this API is running without. Webhooks are still received and processed; this page just has nothing to show." />
      ) : (
        <>
          {rejected > 0 && (
            <div role="alert" className="rounded-lg border border-warning/50 bg-warning/10 p-4 text-sm">
              {rejected} {rejected === 1 ? 'delivery was' : 'deliveries were'} refused for a bad signature in the last week. If Meta is not getting through, check the app secret on the API; otherwise someone is posting to the webhook address without Meta's key.
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Stat label="Events (24 hours)" value={data.summary.total} />
            <Stat label="Processed" value={data.summary.processed} />
            <Stat label="Ignored" value={data.summary.ignored} tone={data.summary.ignored > 0 ? 'warn' : undefined} hint="Nothing was connected for the recipient" />
            <Stat label="Failed" value={data.summary.failed} tone={data.summary.failed > 0 ? 'bad' : undefined} hint="Including events still being retried" />
            <Stat label="Delivered more than once" value={data.summary.redelivered} hint="Meta redelivered them; each was handled once" />
          </div>
          {!data.summary.complete && <p className="-mt-3 text-xs text-muted-foreground">The 24-hour figures count the newest events only; there were more.</p>}

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Recent events</h3>
            {data.events.length === 0 ? (
              <EmptyState icon={Webhook} title="No events match" description={Object.keys(filters).length ? 'Nothing recorded for these filters. Clear one to see more.' : 'No webhook event has been recorded in the last seven days.'} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Received</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Workspace</TableHead>
                    <TableHead className="text-right">Handling</TableHead>
                    <TableHead>Retries</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.events.map((row) => {
                    const status = STATUS[row.status];
                    const reason = reasonOf(row.failureCode);
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatWhen(row.receivedAt)}
                          {row.deliveries > 1 && <span className="block text-xs text-muted-foreground">Delivered {row.deliveries} times</span>}
                        </TableCell>
                        <TableCell>{CHANNEL_LABEL[row.channel] ?? row.channel}</TableCell>
                        <TableCell>{KIND_LABEL[row.kind] ?? row.kind}</TableCell>
                        <TableCell>
                          <Badge variant={status.variant}>{status.label}</Badge>
                          {reason && <span className="mt-1 block max-w-xs text-xs text-muted-foreground">{reason}</span>}
                        </TableCell>
                        <TableCell>{row.organizationName ?? '—'}</TableCell>
                        <TableCell className="text-right" title={row.totalMs !== null ? `${formatMs(row.totalMs)} from arriving to handled` : undefined}>
                          {formatMs(row.durationMs)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{describeAttempts(row)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            <p className="text-xs text-muted-foreground">
              Events are kept for {data.retentionDays} days, and only their kind, times and outcome are kept, never a message or a payload. Failed events are not replayed from here: Meta redelivers what the API answers with an error, and the queue retries an event before giving up.
            </p>
          </Card>

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Deliveries per day</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day (UTC)</TableHead>
                  <TableHead className="text-right">Deliveries</TableHead>
                  <TableHead className="text-right">Events</TableHead>
                  <TableHead className="text-right">Redelivered</TableHead>
                  <TableHead className="text-right">Bad signature</TableHead>
                  <TableHead className="text-right">Not handled here</TableHead>
                  <TableHead className="text-right">Could not queue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...data.days].reverse().map((day) => (
                  <TableRow key={day.day}>
                    <TableCell>{day.day}{day === today ? ' (today)' : ''}</TableCell>
                    <TableCell className="text-right">{day.deliveries.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{day.events.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{day.duplicates.toLocaleString()}</TableCell>
                    <TableCell className={`text-right ${day.rejectedSignature ? 'text-warning' : ''}`}>{day.rejectedSignature.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{day.unsupportedObject.toLocaleString()}</TableCell>
                    <TableCell className={`text-right ${day.queueFailed ? 'text-destructive' : ''}`}>{day.queueFailed.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">A delivery is one request from Meta; it can carry several events. "Not handled here" is an object type this platform does not use.</p>
          </Card>
        </>
      )}
    </div>
  );
}
