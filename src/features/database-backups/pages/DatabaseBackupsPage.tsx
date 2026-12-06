import { DatabaseBackup, HardDrive, ShieldAlert, ShieldCheck } from 'lucide-react';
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
import { RestoreCheckDialog } from '../components/RestoreCheckDialog';
import { formatAge, formatBytes, REASON_LABEL, TARGET_LABEL } from '../format';
import { useDatabaseOverview, useRecordRestoreCheck } from '../hooks';
import type { BackupsSection } from '../types';

/** A restore test older than this is flagged. */
const RESTORE_STALE_DAYS = 90;

const HEALTH: Record<BackupsSection['health'], { label: string; variant: 'success' | 'warning' | 'outline' }> = {
  ok: { label: 'Recent', variant: 'success' },
  stale: { label: 'Overdue', variant: 'warning' },
  unknown: { label: 'Unknown', variant: 'outline' },
};

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/**
 * Database & Backups: the live database, the newest backups in the backup bucket, and when a restore was last proven. Coolify makes the backups; this page
 * reads the bucket (read-only) and keeps a log of restore tests, because a successful upload does not prove a restore works.
 */
export default function DatabaseBackupsPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useDatabaseOverview();
  const record = useRecordRestoreCheck();
  const [dialog, setDialog] = useState(false);
  const data = query.data;

  const backups = data?.backups;
  const objects = backups?.status === 'ok' ? backups.objects : [];
  const lastRestore = data?.restoreChecks;
  const restoreOverdue = lastRestore?.available && (lastRestore.lastSuccessDaysAgo === null || lastRestore.lastSuccessDaysAgo > RESTORE_STALE_DAYS);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Database & Backups"
        description="The live database, the newest backups in the backup bucket, and when a restore was last proven to work."
        showMockNotice={false}
        actions={
          canWrite &&
          lastRestore?.available && (
            <Button
              onClick={() => {
                record.reset();
                setDialog(true);
              }}
            >
              <ShieldCheck className="size-4" aria-hidden />
              Record a restore test
            </Button>
          )
        }
      />

      {query.isError ? (
        <ErrorState title="Couldn't load the database overview" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data || !backups || !lastRestore ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          {backups.health === 'stale' && (
            <div role="alert" className="flex items-start gap-3 rounded-lg border border-warning/50 bg-warning/10 p-4 text-sm">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <p>
                The newest backup is {backups.ageHours !== null ? formatAge(backups.ageHours) : 'old'}, past the {backups.staleAfterHours}-hour limit. Check the backup schedule in Coolify.
              </p>
            </div>
          )}
          {restoreOverdue && (
            <div role="alert" className="flex items-start gap-3 rounded-lg border border-warning/50 bg-warning/10 p-4 text-sm">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <p>
                {lastRestore.lastSuccessDaysAgo === null
                  ? 'No restore has ever been proven to work. A backup that has never been restored is a hope, not a backup. Restore the newest one into a throwaway database and record the result.'
                  : `The last successful restore test was ${lastRestore.lastSuccessDaysAgo} days ago. Test again.`}
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {'error' in data.database ? (
              <Card className="p-4 sm:col-span-2">
                <p className="text-sm text-muted-foreground">The database details could not be read.</p>
              </Card>
            ) : (
              <>
                <Stat label="Database size" value={formatBytes(data.database.sizeBytes)} hint={`${data.database.name} · ${data.database.version}`} />
                <Stat label="Tables" value={data.database.tableCount} />
                <Stat label="Connections" value={`${data.database.connections.inUse} / ${data.database.connections.max}`} hint="in use / allowed" />
              </>
            )}
            <Stat label="Last restore proven" value={lastRestore.lastSuccessAt ? formatWhen(lastRestore.lastSuccessAt) : lastRestore.available ? 'Never' : 'Unavailable'} hint={lastRestore.lastSuccessDaysAgo !== null ? `${lastRestore.lastSuccessDaysAgo} days ago` : undefined} />
          </div>

          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">Backups in the bucket</h3>
              {backups.status === 'ok' && <Badge variant={HEALTH[backups.health].variant}>{HEALTH[backups.health].label}</Badge>}
              {backups.status === 'ok' && backups.latestAt && (
                <span className="text-xs text-muted-foreground">
                  Newest: {formatWhen(backups.latestAt)}
                  {backups.ageHours !== null ? ` (${formatAge(backups.ageHours)})` : ''}
                </span>
              )}
            </div>
            {backups.status === 'not_configured' ? (
              <EmptyState
                icon={HardDrive}
                title="The backup bucket is not connected"
                description={
                  backups.partial
                    ? 'Some of the BACKUP_R2_* settings are set on the API, but not all four. Set BACKUP_R2_ENDPOINT, BACKUP_R2_ACCESS_KEY_ID, BACKUP_R2_SECRET_ACCESS_KEY and BACKUP_R2_BUCKET.'
                    : 'Set BACKUP_R2_ENDPOINT, BACKUP_R2_ACCESS_KEY_ID, BACKUP_R2_SECRET_ACCESS_KEY and BACKUP_R2_BUCKET on the API, with a token that can only list the backup bucket. Until then this page cannot show when the last backup landed; check it in Coolify.'
                }
              />
            ) : backups.status === 'unreachable' ? (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{REASON_LABEL[backups.reason]}</p>
            ) : objects.length === 0 ? (
              <EmptyState icon={DatabaseBackup} title="The bucket has no backups" description="Nothing was found under the configured bucket and prefix." />
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>File</TableHead>
                      <TableHead>Size</TableHead>
                      <TableHead>Taken</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {objects.map((object) => (
                      <TableRow key={`${object.name}-${object.lastModified}`}>
                        <TableCell className="font-mono text-xs">{object.name}</TableCell>
                        <TableCell>{formatBytes(object.sizeBytes)}</TableCell>
                        <TableCell>{formatWhen(object.lastModified)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {backups.truncated && <p className="text-xs text-muted-foreground">The bucket holds more objects than were read; the newest are shown.</p>}
              </>
            )}
            <p className="text-xs text-muted-foreground">
              A dump of a single database does not contain the database roles (ormitech_app, ormitech_platform and so on). Check that your backup schedule also covers them, or that you can recreate them, before you rely on it.
            </p>
          </Card>

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Restore tests</h3>
            {!lastRestore.available ? (
              <p className="text-sm text-muted-foreground">The restore log is not set up yet: migration 0117 has not been applied.</p>
            ) : lastRestore.items.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="No restore tests recorded" description="After you restore a backup somewhere safe and check it, record the result here." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tested</TableHead>
                    <TableHead>Backup from</TableHead>
                    <TableHead>Restored into</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lastRestore.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{formatWhen(item.checkedAt)}</TableCell>
                      <TableCell>
                        {formatWhen(item.backupTakenAt)}
                        {item.backupRef && <span className="block font-mono text-xs text-muted-foreground">{item.backupRef}</span>}
                      </TableCell>
                      <TableCell>{TARGET_LABEL[item.target] ?? item.target}</TableCell>
                      <TableCell>
                        <Badge variant={item.result === 'success' ? 'success' : 'destructive'}>{item.result === 'success' ? 'Worked' : 'Failed'}</Badge>
                      </TableCell>
                      <TableCell className="max-w-sm whitespace-pre-wrap text-sm text-muted-foreground">{item.notes || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          {!('error' in data.database) && data.database.tables.length > 0 && (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold">Largest tables</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Table</TableHead>
                    <TableHead>Rows (estimate)</TableHead>
                    <TableHead>Size</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.database.tables.map((table) => (
                    <TableRow key={table.name}>
                      <TableCell className="font-mono text-xs">{table.name}</TableCell>
                      <TableCell>{table.estimatedRows.toLocaleString()}</TableCell>
                      <TableCell>{formatBytes(table.sizeBytes)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}

      <RestoreCheckDialog
        open={dialog}
        onOpenChange={setDialog}
        isPending={record.isPending}
        error={record.error}
        suggestedTakenAt={objects[0]?.lastModified ?? null}
        suggestedRef={objects[0]?.name ?? null}
        onSubmit={async (input) => {
          try {
            await record.mutateAsync(input);
            setDialog(false);
          } catch {
            // Shown inside the dialog.
          }
        }}
      />
    </div>
  );
}
