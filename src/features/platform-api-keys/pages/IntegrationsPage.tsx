import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { useIntegrations } from '../hooks';

/**
 * A read-only picture of the platform's integrations: what can be connected and how many customer channels of each kind are connected, failing or
 * waiting. Customers connect their own channels in their workspace; nothing here changes a connection or shows a credential.
 */
export default function IntegrationsPage({ view = 'overview' }: { view?: 'overview' | 'health' }) {
  const query = useIntegrations();
  const rows = query.data?.integrations;
  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title={view === 'health' ? 'Channel Health' : 'Integrations'} description={view === 'health' ? 'How many customer channels of each kind are connected, failing or waiting, and when they were last checked. Read-only.' : 'What can be connected, and how many customer channels of each kind are connected, failing or waiting. Read-only.'} />
      {query.isError && !rows ? (
        <ErrorState title="Couldn't load integrations" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !rows ? (
        <Skeleton className="h-64 w-full" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No integrations are defined yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Integration</TableHead>
              {view === 'overview' && <TableHead>Availability</TableHead>}
              <TableHead>Connected</TableHead>
              <TableHead>Failing</TableHead>
              <TableHead>Waiting</TableHead>
              <TableHead>Workspaces</TableHead>
              <TableHead>Last health check</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell>
                  {row.name}
                  {view === 'overview' && row.description && <span className="block text-xs text-muted-foreground">{row.description}</span>}
                </TableCell>
                {view === 'overview' && (
                  <TableCell>
                    <Badge variant="outline">{row.availability.replace(/_/g, ' ')}</Badge>
                  </TableCell>
                )}
                <TableCell>{row.connected}</TableCell>
                <TableCell>{row.error > 0 ? <Badge variant="destructive">{row.error}</Badge> : 0}</TableCell>
                <TableCell>{row.pending}</TableCell>
                <TableCell>{row.workspaces}</TableCell>
                <TableCell className="text-xs">{row.lastHealthCheckAt ? new Date(row.lastHealthCheckAt).toLocaleString() : '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
