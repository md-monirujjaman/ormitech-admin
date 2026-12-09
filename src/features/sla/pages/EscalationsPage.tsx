import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { ACTION_LABEL, PRIORITIES, TRIGGER_LABEL } from '../format';
import { useCreateRule, useDeleteRule, useSla, useUpdateRule } from '../hooks';
import type { Priority, RuleAction, Trigger } from '../types';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

/**
 * Escalation rules for the support desk: when a request reaches a step of its SLA (nearly due, overdue), email the Super Admins or an address, or assign an
 * unclaimed request to a moderator. A rule runs once per request. Rules are created off, and nothing runs until automatic escalation is switched on, which
 * needs measuring, an enabled target and an enabled rule. The history below is what actually ran.
 */
export default function EscalationsPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useSla();
  const create = useCreateRule();
  const update = useUpdateRule();
  const remove = useDeleteRule();
  const data = query.data;
  const [name, setName] = useState('');
  const [level, setLevel] = useState('1');
  const [trigger, setTrigger] = useState<Trigger>('first_response_breach');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [action, setAction] = useState<RuleAction>('notify_super_admins');
  const [target, setTarget] = useState('');
  const [error, setError] = useState<string | null>(null);
  const escalationOn = data?.settings.find((setting) => setting.key === 'sla.escalation_enabled')?.value === true;

  async function add() {
    setError(null);
    try {
      await create.mutateAsync({ name: name.trim(), level: Number(level), trigger, priority: priority || null, action, target: action === 'notify_super_admins' ? null : target.trim(), enabled: false });
      setName('');
      setTarget('');
    } catch (failure) {
      setError(apiErrorMessage(failure, 'The rule could not be saved.'));
    }
  }

  async function run(work: Promise<unknown>) {
    setError(null);
    try {
      await work;
    } catch (failure) {
      setError(apiErrorMessage(failure, 'That change could not be saved.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Escalations" description="What happens when a support request reaches a step of its SLA. A rule runs once per request." />
      {query.isError && !data ? (
        <ErrorState title="Couldn't load escalations" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            {escalationOn ? 'Automatic escalation is on: enabled rules run when their step is reached.' : 'Automatic escalation is off. Rules do nothing yet. Switch it on from SLA Management once measuring, a target and a rule are set.'}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Rules</h2>
            {data.rules.length === 0 ? (
              <p className="text-sm text-muted-foreground">No rules yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Then</TableHead>
                    <TableHead>On</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rules.map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell>{rule.name}</TableCell>
                      <TableCell>{rule.level}</TableCell>
                      <TableCell>{TRIGGER_LABEL[rule.trigger]}</TableCell>
                      <TableCell className="capitalize">{rule.priority ?? 'any'}</TableCell>
                      <TableCell>
                        {ACTION_LABEL[rule.action]}
                        {rule.target && <span className="block text-xs text-muted-foreground">{rule.target}</span>}
                      </TableCell>
                      <TableCell>
                        <input aria-label={`${rule.name} enabled`} type="checkbox" checked={rule.enabled} disabled={!canWrite} onChange={(event) => void run(update.mutateAsync({ id: rule.id, input: { enabled: event.target.checked } }))} />
                      </TableCell>
                      <TableCell>
                        {canWrite && (
                          <Button size="sm" variant="outline" aria-label={`Delete ${rule.name}`} onClick={() => void run(remove.mutateAsync(rule.id))}>
                            Delete
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          {canWrite && (
            <Card className="space-y-3 p-4">
              <h2 className="text-sm font-medium">Add a rule (created off)</h2>
              <div className="flex flex-wrap items-end gap-2">
                <input aria-label="Rule name" placeholder="Name" className={`${INPUT} w-56`} value={name} onChange={(event) => setName(event.target.value)} />
                <select aria-label="Level" className={INPUT} value={level} onChange={(event) => setLevel(event.target.value)}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={value}>
                      Level {value}
                    </option>
                  ))}
                </select>
                <select aria-label="Trigger" className={INPUT} value={trigger} onChange={(event) => setTrigger(event.target.value as Trigger)}>
                  {data.triggers.map((value) => (
                    <option key={value} value={value}>
                      {TRIGGER_LABEL[value]}
                    </option>
                  ))}
                </select>
                <select aria-label="Priority" className={INPUT} value={priority} onChange={(event) => setPriority(event.target.value as Priority | '')}>
                  <option value="">Any priority</option>
                  {PRIORITIES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
                <select aria-label="Action" className={INPUT} value={action} onChange={(event) => setAction(event.target.value as RuleAction)}>
                  {data.actions.map((value) => (
                    <option key={value} value={value}>
                      {ACTION_LABEL[value]}
                    </option>
                  ))}
                </select>
                {action !== 'notify_super_admins' && <input aria-label="Target" placeholder={action === 'notify_email' ? 'name@example.com' : 'Moderator admin ID'} className={`${INPUT} w-72`} value={target} onChange={(event) => setTarget(event.target.value)} />}
                <Button size="sm" disabled={!name.trim() || create.isPending} onClick={() => void add()}>
                  Add rule
                </Button>
              </div>
            </Card>
          )}

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">What ran</h2>
            {data.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">No escalation has run.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Rule</TableHead>
                    <TableHead>Step</TableHead>
                    <TableHead>Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="whitespace-nowrap text-xs">{new Date(event.at).toLocaleString()}</TableCell>
                      <TableCell>
                        {event.ruleName} <span className="text-xs text-muted-foreground">(level {event.level})</span>
                      </TableCell>
                      <TableCell className="text-xs">{TRIGGER_LABEL[event.trigger]}</TableCell>
                      <TableCell>
                        <Badge variant={event.result === 'done' ? 'success' : event.result === 'failed' ? 'destructive' : 'outline'}>{event.result}</Badge>
                        {event.detail && <span className="ml-2 text-xs text-muted-foreground">{event.detail}</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
