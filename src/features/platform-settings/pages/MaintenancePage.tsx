import { TriangleAlert, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatWhen, fromLocalInput, toLocalInput } from '@/features/announcements/schedule';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { useMaintenance, useSetMaintenance } from '../hooks';

const CONFIRM_WORD = 'MAINTENANCE';

/**
 * Maintenance mode: while it is on, customers and the public chat widget get a 503 with the message below, and administrators, health checks and
 * channel webhooks keep working. Switching it on needs a typed confirmation, because it stops every customer at once.
 */
export default function MaintenancePage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useMaintenance();
  const save = useSetMaintenance();

  const [message, setMessage] = useState('');
  const [expectedBack, setExpectedBack] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');

  const state = query.data;
  useEffect(() => {
    if (state) {
      setMessage(state.message);
      setExpectedBack(state.expectedBackAt ? toLocalInput(state.expectedBackAt) : '');
    }
  }, [state]);

  const expectedIso = expectedBack ? fromLocalInput(expectedBack) : null;
  const problem =
    message.trim().length === 0
      ? 'Write the message customers will see.'
      : message.length > 300
        ? 'The message can be at most 300 characters.'
        : expectedBack && !expectedIso
          ? 'Expected back is not a valid date and time.'
          : expectedIso && Date.parse(expectedIso) <= Date.now()
            ? 'Expected back must be in the future.'
            : null;
  const dirty = state !== undefined && (message !== state.message || (expectedIso ?? null) !== (state.expectedBackAt ? new Date(state.expectedBackAt).toISOString() : null));

  const input = (enabled: boolean) => ({ enabled, message: message.trim(), expectedBackAt: expectedIso ?? '' });

  return (
    <div className="space-y-6">
      <PageHeader title="Maintenance Mode" description="Turn customers away with a message while you work on the platform." showMockNotice={false} />

      {query.isError ? (
        <ErrorState title="Couldn't load maintenance mode" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !state ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <div className="grid max-w-3xl gap-4">
          <Card className={`flex flex-wrap items-center justify-between gap-4 p-5 ${state.enabled ? 'border-warning/50 bg-warning/5' : ''}`}>
            <div className="flex items-center gap-3">
              <div className={`flex size-10 items-center justify-center rounded-full ${state.enabled ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success'}`}>
                <Wrench className="size-5" aria-hidden />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">Customers are {state.enabled ? 'being turned away' : 'being served normally'}</h3>
                  <Badge variant={state.enabled ? 'warning' : 'success'}>{state.enabled ? 'On' : 'Off'}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {state.updatedAt ? `Last changed ${formatWhen(state.updatedAt)}.` : 'Never switched on.'}
                  {state.enabled && state.expectedBackAt ? ` Expected back ${formatWhen(state.expectedBackAt)}.` : ''}
                </p>
              </div>
            </div>
            {canWrite &&
              (state.enabled ? (
                <Button disabled={save.isPending} onClick={() => save.mutate({ enabled: false })}>
                  {save.isPending ? 'Switching off…' : 'Switch off'}
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  disabled={problem !== null}
                  onClick={() => {
                    save.reset();
                    setTyped('');
                    setConfirming(true);
                  }}
                >
                  Switch on…
                </Button>
              ))}
          </Card>

          <Card className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="maintenance-message">Message customers see</Label>
              <Textarea id="maintenance-message" rows={3} maxLength={300} value={message} disabled={!canWrite} onChange={(event) => setMessage(event.target.value)} />
              <p className="text-xs text-muted-foreground">{message.length}/300. Returned with the 503 and published at /system/maintenance for apps that want to show a notice.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maintenance-back">Expected back (optional)</Label>
              <Input id="maintenance-back" type="datetime-local" className="w-64" value={expectedBack} disabled={!canWrite} onChange={(event) => setExpectedBack(event.target.value)} />
              <p className="text-xs text-muted-foreground">Sets how long browsers and integrations are told to wait before trying again (at most an hour).</p>
            </div>
            {problem && (message !== state.message || expectedBack !== '') && <p className="text-xs text-destructive">{problem}</p>}
            {save.error != null && !confirming && <p className="text-xs text-destructive">{apiErrorMessage(save.error, 'The change could not be saved.')}</p>}
            {canWrite && state.enabled && (
              <div className="flex items-center gap-3">
                <Button variant="outline" disabled={!dirty || problem !== null || save.isPending} onClick={() => save.mutate(input(true))}>
                  Update message
                </Button>
              </div>
            )}
          </Card>

          <Card className="space-y-2 p-5 text-sm">
            <h3 className="flex items-center gap-2 font-semibold">
              <TriangleAlert className="size-4 text-warning" aria-hidden /> What it does and does not do
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Every customer-facing API request and the public chat widget get a 503 with the message above.</li>
              <li>The admin panel, health checks, channel webhooks and the maintenance status endpoint keep working.</li>
              <li>Background work keeps running: messages already accepted are still processed and replied to.</li>
              <li>The apps are not changed: the client and website show whatever they show for a 503, until they are taught to read the status endpoint.</li>
              <li>The setting is cached for up to 10 seconds per API server, so it takes a moment to apply everywhere.</li>
            </ul>
          </Card>
        </div>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Switch on maintenance mode?</DialogTitle>
            <DialogDescription>Every customer and the public chat widget will be refused straight away. Administrators are not affected.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              if (typed !== CONFIRM_WORD) return;
              try {
                await save.mutateAsync(input(true));
                setConfirming(false);
              } catch {
                // Shown below.
              }
            }}
          >
            <p className="rounded-md bg-muted px-3 py-2 text-sm">“{message.trim()}”</p>
            <div className="space-y-1.5">
              <Label htmlFor="maintenance-confirm">
                Type <strong>{CONFIRM_WORD}</strong> to confirm
              </Label>
              <Input id="maintenance-confirm" autoFocus autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
            </div>
            {save.error != null && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{apiErrorMessage(save.error, 'Maintenance mode could not be switched on.')}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={typed !== CONFIRM_WORD || save.isPending}>
                {save.isPending ? 'Switching on…' : 'Switch on'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
