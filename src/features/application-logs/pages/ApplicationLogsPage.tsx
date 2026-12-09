import { ScrollText } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { useApplicationLogs } from '../hooks';
import type { LogLevel } from '../types';

const SELECT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
const TONE: Record<LogLevel, 'warning' | 'destructive'> = { warn: 'warning', error: 'destructive', fatal: 'destructive' };

/**
 * The latest warnings and errors of the API, searchable by level, source, text and request id. They are kept in the API's memory only (the last 2000, since it
 * last started), so there is nothing stored and nothing to pay for; the container output in Coolify holds the full history. Secrets were removed before they
 * were kept.
 */
export default function ApplicationLogsPage() {
  const [level, setLevel] = useState<LogLevel | ''>('');
  const [source, setSource] = useState('');
  const [q, setQ] = useState('');
  const [requestId, setRequestId] = useState('');
  const query = useApplicationLogs({ level: level || undefined, source: source || undefined, q: q.trim() || undefined, requestId: requestId.trim() || undefined });
  const data = query.data;

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Application Logs" description="Recent warnings and errors from the API. Kept in memory only: the last 2000 since the API last started. The full history is in the Coolify container output." />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
        <select aria-label="Level" className={SELECT} value={level} onChange={(event) => setLevel(event.target.value as LogLevel | '')}>
          <option value="">All levels</option>
          <option value="warn">Warnings</option>
          <option value="error">Errors</option>
          <option value="fatal">Fatal</option>
        </select>
        <select aria-label="Source" className={SELECT} value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="">All sources</option>
          {source && !data?.sources.includes(source) && <option value={source}>{source}</option>}
          {data?.sources.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <input aria-label="Search text" placeholder="Search message or source" className={`${SELECT} w-64`} value={q} onChange={(event) => setQ(event.target.value)} />
        <input aria-label="Request ID" placeholder="Request ID" className={`${SELECT} w-56`} value={requestId} onChange={(event) => setRequestId(event.target.value)} />
      </div>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load application logs" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>{data.total} kept</span>
            <span>· {data.byLevel.fatal} fatal</span>
            <span>· {data.byLevel.error} errors</span>
            <span>· {data.byLevel.warn} warnings</span>
            <span>· since {new Date(data.startedAt).toLocaleString()}</span>
            {data.matched > data.items.length && <span>· showing the newest {data.items.length} of {data.matched} matches</span>}
          </div>
          {data.items.length === 0 ? (
            <EmptyState icon={ScrollText} title="Nothing matches" description={data.total === 0 ? 'No warning or error has been logged since the API started.' : 'No kept entry matches these filters.'} />
          ) : (
            <Card className="overflow-x-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Request ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs">{new Date(entry.at).toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant={TONE[entry.level]}>{entry.level}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{entry.source}</TableCell>
                      <TableCell className="max-w-xl break-words font-mono text-xs">{entry.message}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {entry.requestId ? (
                          <button type="button" className="underline-offset-2 hover:underline" onClick={() => setRequestId(entry.requestId!)} title="Show only this request">
                            {entry.requestId}
                          </button>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
