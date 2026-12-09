import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { formatMinutes, label, PRIORITIES, STATE_LABEL, STATE_TONE } from '../format';
import { useSavePolicy, useSaveCategories, useSaveSlaSetting, useSla } from '../hooks';
import type { Priority, SlaOverview, SlaPolicyRow } from '../types';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </Card>
  );
}

function PolicyRow({ row, canWrite, onSave }: { row: SlaPolicyRow; canWrite: boolean; onSave: (input: { firstResponseMinutes: number; resolutionMinutes: number; warningPercent: number; enabled: boolean }) => Promise<void> }) {
  const [first, setFirst] = useState(String(row.firstResponseMinutes ?? ''));
  const [resolution, setResolution] = useState(String(row.resolutionMinutes ?? ''));
  const [warning, setWarning] = useState(String(row.warningPercent));
  const [enabled, setEnabled] = useState(row.enabled);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setFirst(String(row.firstResponseMinutes ?? ''));
    setResolution(String(row.resolutionMinutes ?? ''));
    setWarning(String(row.warningPercent));
    setEnabled(row.enabled);
  }, [row]);

  async function save() {
    setError(null);
    setSaving(true);
    try {
      await onSave({ firstResponseMinutes: Number(first), resolutionMinutes: Number(resolution), warningPercent: Number(warning), enabled });
    } catch (failure) {
      setError(apiErrorMessage(failure, 'That target could not be saved.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <TableRow>
      <TableCell className="font-medium capitalize">{row.priority}</TableCell>
      <TableCell>
        <input aria-label={`${row.priority} first response minutes`} type="number" min={1} className={`${INPUT} w-28`} value={first} disabled={!canWrite} onChange={(event) => setFirst(event.target.value)} />
      </TableCell>
      <TableCell>
        <input aria-label={`${row.priority} resolution minutes`} type="number" min={1} className={`${INPUT} w-28`} value={resolution} disabled={!canWrite} onChange={(event) => setResolution(event.target.value)} />
      </TableCell>
      <TableCell>
        <input aria-label={`${row.priority} warning percent`} type="number" min={1} max={99} className={`${INPUT} w-20`} value={warning} disabled={!canWrite} onChange={(event) => setWarning(event.target.value)} />
      </TableCell>
      <TableCell>
        <input aria-label={`${row.priority} enabled`} type="checkbox" checked={enabled} disabled={!canWrite} onChange={(event) => setEnabled(event.target.checked)} />
      </TableCell>
      <TableCell>
        {canWrite && (
          <Button size="sm" variant="outline" disabled={saving || !first || !resolution} onClick={() => void save()}>
            Save
          </Button>
        )}
        {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
      </TableCell>
    </TableRow>
  );
}

function Settings({ data, canWrite }: { data: SlaOverview; canWrite: boolean }) {
  const save = useSaveSlaSetting();
  const [draft, setDraft] = useState<Record<string, string | boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => setDraft(Object.fromEntries(data.settings.map((setting) => [setting.key, setting.value]))), [data.settings]);

  async function commit(key: string, value: string | boolean) {
    setErrors((current) => ({ ...current, [key]: '' }));
    try {
      await save.mutateAsync({ key, value });
    } catch (failure) {
      setErrors((current) => ({ ...current, [key]: apiErrorMessage(failure, 'That value could not be saved.') }));
      setDraft((current) => ({ ...current, [key]: data.settings.find((setting) => setting.key === key)!.value }));
    }
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.settings.map((setting) => (
        <div key={setting.key} className="space-y-1">
          {setting.type === 'boolean' ? (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={draft[setting.key] === true} disabled={!canWrite || save.isPending} onChange={(event) => void commit(setting.key, event.target.checked)} />
              <span>
                <span className="font-medium">{setting.label}</span>
                <span className="block text-xs text-muted-foreground">{setting.description}</span>
              </span>
            </label>
          ) : (
            <>
              <label className="text-sm font-medium" htmlFor={setting.key}>
                {setting.label}
              </label>
              <div className="flex gap-2">
                <input id={setting.key} className={`${INPUT} flex-1`} value={String(draft[setting.key] ?? '')} disabled={!canWrite} onChange={(event) => setDraft((current) => ({ ...current, [setting.key]: event.target.value }))} />
                {canWrite && (
                  <Button size="sm" variant="outline" disabled={save.isPending || draft[setting.key] === setting.value} onClick={() => void commit(setting.key, String(draft[setting.key]))}>
                    Save
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{setting.description}</p>
            </>
          )}
          {errors[setting.key] && <p role="alert" className="text-xs text-destructive">{errors[setting.key]}</p>}
        </div>
      ))}
    </div>
  );
}

/**
 * Support SLA management for the platform support desk (Fast Support): the targets per priority, which priority each category counts as, business hours,
 * and how the open requests stand against them. Everything is off until the Super Admin sets targets and switches measuring on; nothing here is shown to
 * customers. Escalation rules are on the Escalations page.
 */
export default function SlaPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useSla();
  const savePolicy = useSavePolicy();
  const saveCategories = useSaveCategories();
  const data = query.data;
  const measuring = data?.settings.find((setting) => setting.key === 'sla.enabled')?.value === true;

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="SLA Management" description="Response and resolution targets for the support desk, by priority. Internal only: nothing here is promised to customers." />
      {query.isError && !data ? (
        <ErrorState title="Couldn't load SLA settings" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            {measuring ? 'Measuring is on: open requests below are judged against the targets.' : 'Measuring is off. Set a target, then switch it on below. Until then no request is judged and nothing is escalated.'}
          </div>

          <Section title="Settings" hint="Business hours count only the hours and days chosen, in the chosen time zone. Off means the clock runs around the clock. The clock does not pause while a request waits for the customer.">
            <Settings data={data} canWrite={canWrite} />
            {data.settings.find((setting) => setting.key === 'sla.business_hours_enabled')?.value === true && !data.hoursInEffect && (
              <p role="alert" className="text-xs text-destructive">The business hours are not valid (the end must be after the start, with at least one day), so the clock runs around the clock for now.</p>
            )}
          </Section>

          <Section title="Targets by priority" hint="A priority with no enabled target is not measured. Minutes. The resolution target cannot be shorter than the first-response target.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Priority</TableHead>
                  <TableHead>First response (min)</TableHead>
                  <TableHead>Resolution (min)</TableHead>
                  <TableHead>Warn at %</TableHead>
                  <TableHead>On</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.policies.map((row) => (
                  <PolicyRow key={row.priority} row={row} canWrite={canWrite} onSave={(input) => savePolicy.mutateAsync({ priority: row.priority, input }).then(() => undefined)} />
                ))}
              </TableBody>
            </Table>
          </Section>

          <Section title="Category priority" hint="A support request has a category, not a priority. Choose what each category counts as. Unset categories count as normal.">
            <div className="grid gap-2 md:grid-cols-2">
              {data.categories.map((row) => (
                <label key={row.category} className="flex items-center justify-between gap-3 text-sm">
                  <span>{row.label}</span>
                  <select
                    aria-label={`${row.label} priority`}
                    className={INPUT}
                    value={row.priority ?? ''}
                    disabled={!canWrite || saveCategories.isPending}
                    onChange={(event) => saveCategories.mutate({ [row.category]: (event.target.value || null) as Priority | null })}
                  >
                    <option value="">Normal (default)</option>
                    {PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {saveCategories.isError && <p role="alert" className="text-xs text-destructive">{apiErrorMessage(saveCategories.error, 'Could not save.')}</p>}
          </Section>

          <Section title="Where requests stand">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Open requests" value={data.report.open} />
              <Stat label="Nearly due" value={data.report.atRisk} />
              <Stat label="Overdue" value={data.report.breached} />
              <Stat label="Finished, last 30 days" value={data.report.last30Days.measured} hint={`First response met ${data.report.last30Days.firstResponseMet}, missed ${data.report.last30Days.firstResponseMissed}. Resolution met ${data.report.last30Days.resolutionMet}, missed ${data.report.last30Days.resolutionMissed}.`} />
            </div>
            {data.openRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open requests.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Request</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>First response</TableHead>
                    <TableHead>Resolution</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.openRequests.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <p className="text-sm">{row.subject}</p>
                        <p className="text-xs text-muted-foreground">
                          {label(row.category)} · {label(row.status)}
                          {row.assignedModeratorName ? ` · ${row.assignedModeratorName}` : ''}
                        </p>
                      </TableCell>
                      <TableCell className="capitalize">{row.priority}</TableCell>
                      <TableCell>{metric(row.firstResponse)}</TableCell>
                      <TableCell>{metric(row.resolution)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

function Stat({ label: text, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{text}</p>
      <p className="text-xl font-semibold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function metric(value: SlaOverview['openRequests'][number]['firstResponse']) {
  if (!value) return <span className="text-xs text-muted-foreground">No target</span>;
  return (
    <div className="space-y-0.5">
      <Badge variant={STATE_TONE[value.state]}>{STATE_LABEL[value.state]}</Badge>
      <p className="text-xs text-muted-foreground">
        {formatMinutes(value.elapsedMinutes)} of {formatMinutes(value.targetMinutes)}
      </p>
    </div>
  );
}
