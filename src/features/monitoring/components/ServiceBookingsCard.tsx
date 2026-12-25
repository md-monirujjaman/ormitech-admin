import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrganizations } from '@/features/organizations/hooks';
import type { ServiceBookingsMonitoring } from '@/types/monitoring';
import { StatusPill, type Tone } from './StatusPill';

const STATUS: Record<ServiceBookingsMonitoring['status'], { label: string; tone: Tone }> = {
  ok: { label: 'Healthy', tone: 'ok' },
  attention: { label: 'Needs attention', tone: 'warn' },
  unavailable: { label: 'Unavailable', tone: 'bad' },
};

function Tile({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className="rounded-lg border border-border px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${alert && value > 0 ? 'text-destructive' : 'text-foreground'}`}>{value.toLocaleString()}</p>
    </div>
  );
}

/** The workspaces behind the alert, by name. Its own component, so names are only read when there is something to name. */
function Workspaces({ rows }: { rows: ServiceBookingsMonitoring['byWorkspace'] }) {
  const organizations = useOrganizations({ page: 1, pageSize: 100 });
  return (
    <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Workspaces with late reminders or unanswered requests">
      {rows.map((row) => (
        <li key={row.organizationId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
          <Link to={`/organizations/${row.organizationId}`} className="font-medium text-foreground hover:underline">
            {organizations.data?.items.find((organization) => organization.id === row.organizationId)?.name ?? row.organizationId}
          </Link>
          <span className="text-muted-foreground">
            {[row.remindersOverdue ? `${row.remindersOverdue} late ${row.remindersOverdue === 1 ? 'reminder' : 'reminders'}` : null, row.unansweredSoon ? `${row.unansweredSoon} unanswered` : null].filter(Boolean).join(' · ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ServiceBookingsCard({ bookings }: { bookings: ServiceBookingsMonitoring }) {
  const status = STATUS[bookings.status];
  const { counts } = bookings;
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base font-semibold text-foreground">Service bookings</CardTitle>
          <CardDescription>Requests waiting for an answer, and reminders. Reminders have no queue: a check every 5 minutes sends them.</CardDescription>
        </div>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </CardHeader>
      <CardContent className="space-y-4">
        {counts === null ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">The bookings could not be read, so their counts are not shown.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Tile label="Waiting for an answer" value={counts.waiting} />
            <Tile label="Not answered in time" value={counts.unanswered} />
            <Tile label="Of those, next 24 hours" value={counts.unansweredSoon} alert />
            <Tile label="Reminders to send" value={counts.remindersScheduled} />
            <Tile label="Reminders late" value={counts.remindersOverdue} alert />
          </div>
        )}
        {bookings.byWorkspace.length > 0 && <Workspaces rows={bookings.byWorkspace} />}
      </CardContent>
    </Card>
  );
}
