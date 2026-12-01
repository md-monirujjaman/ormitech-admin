import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { useRevokeAddon, useSetUserPlan } from '../hooks';
import { featureLabel, limitLabel, limitText, unitText } from '../labels';
import type { UserSubscription } from '../types';
import { GrantAddonDialog, type GrantTarget } from './GrantAddonDialog';

const formatDate = (value: string) => new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });

/**
 * One user's plan, what it includes, the add-ons on top of it and the workspaces that follow. This is the only place a plan is set: the
 * plan belongs to the user and every workspace they own follows it.
 */
export function PlanAndFeaturesPanel({ subscription, canWrite }: { subscription: UserSubscription; canWrite: boolean }) {
  const { user, plan, plans, addons, catalog, workspaces } = subscription;
  const setPlan = useSetUserPlan();
  const revoke = useRevokeAddon();
  const [choice, setChoice] = useState<string | null>(null);
  const [confirmingPlan, setConfirmingPlan] = useState(false);
  const [adding, setAdding] = useState<GrantTarget | null>(null);
  const [pick, setPick] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Free first, then the rest as the API lists them.
  const ordered = [...plans].sort((a, b) => Number(b.slug === 'free') - Number(a.slug === 'free'));
  const selected = choice ?? plan.slug;
  const current = plans.find((candidate) => candidate.slug === plan.slug);
  const selectedName = plans.find((candidate) => candidate.slug === selected)?.name ?? selected;
  const upgrade = selected !== plan.slug;

  const owned = new Set(addons.map((addon) => addon.key));
  // A feature the plan includes is shown as included and cannot be added; a disabled entry is no longer offered.
  const offered = catalog.filter((entry) => entry.enabled && !entry.includedInPlan && (entry.kind === 'limit' || !owned.has(entry.key)));
  const includedEntries = catalog.filter((entry) => entry.includedInPlan);
  const removingAddon = addons.find((addon) => addon.key === removing);

  return (
    <div className="space-y-6">
      {message && (
        <p role="status" className="rounded-md border border-success/40 bg-success/10 p-3 text-sm">
          {message}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Plan</CardTitle>
          <CardDescription>The plan belongs to {user.name}. Every workspace they own follows it. New users start on Free.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-plan">Current plan: {plan.name}</Label>
              <select id="user-plan" disabled={!canWrite} className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={selected} onChange={(event) => setChoice(event.target.value)}>
                {ordered.map((option) => (
                  <option key={option.slug} value={option.slug}>
                    {option.name}
                  </option>
                ))}
              </select>
            </div>
            {canWrite && (
              <Button
                type="button"
                disabled={!upgrade || setPlan.isPending}
                onClick={() => {
                  setPlan.reset();
                  setConfirmingPlan(true);
                }}
              >
                {plan.slug === 'free' ? 'Upgrade plan' : 'Change plan'}
              </Button>
            )}
          </div>
          {setPlan.error && !confirmingPlan ? <p role="alert" className="text-xs text-destructive">{apiErrorMessage(setPlan.error, 'The plan could not be changed.')}</p> : null}

          <div className="grid gap-6 md:grid-cols-2">
            <section aria-label="Included features" className="space-y-2">
              <h3 className="text-sm font-semibold">What {plan.name} includes</h3>
              {current && current.features.length > 0 ? (
                <ul className="space-y-1 text-sm">
                  {current.features.map((key) => (
                    <li key={key}>{featureLabel(key)}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No features are switched on for this plan.</p>
              )}
            </section>
            <section aria-label="Included limits" className="space-y-2">
              <h3 className="text-sm font-semibold">Limits</h3>
              {current && Object.keys(current.limits).length > 0 ? (
                <ul className="space-y-1 text-sm">
                  {Object.entries(current.limits).map(([key, limit]) => (
                    <li key={key} className="flex justify-between gap-4">
                      <span>{limitLabel(key)}</span>
                      <span className="tabular-nums text-muted-foreground">{limitText(key, limit)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">This plan sets no limits.</p>
              )}
            </section>
          </div>
          <p className="text-xs text-muted-foreground">To change what a plan includes, edit it on the Plans page.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add-ons</CardTitle>
          <CardDescription>Something the plan does not include can be added here, on top of the plan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {addons.length === 0 ? (
            <p className="text-sm text-muted-foreground">This user has no add-ons.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Add-on</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Why</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {addons.map((addon) => (
                  <TableRow key={addon.key}>
                    <TableCell>
                      <span className="font-medium">{addon.name}</span>
                      {addon.includedInPlan && (
                        <Badge variant="secondary" className="ml-2">
                          Included in plan
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{addon.kind === 'limit' ? addon.quantity : '—'}</TableCell>
                    <TableCell className="text-muted-foreground">{addon.reason ?? '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(addon.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      {canWrite && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Remove ${addon.name}`}
                          onClick={() => {
                            revoke.reset();
                            setRemoving(addon.key);
                          }}
                        >
                          Remove
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {includedEntries.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Already in the plan, so they cannot be added: {includedEntries.map((entry) => entry.name).join(', ')}.
            </p>
          )}

          {canWrite &&
            (offered.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing else can be added. Add-ons are made on the Add-ons page.</p>
            ) : (
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="addon-pick">Add an add-on</Label>
                  <select id="addon-pick" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={pick} onChange={(event) => setPick(event.target.value)}>
                    <option value="">Choose one…</option>
                    {offered.map((entry) => (
                      <option key={entry.key} value={entry.key}>
                        {entry.name}
                        {entry.kind === 'limit' ? ` (${unitText(entry.targetKey, entry.unitAmount)} each)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!pick}
                  onClick={() => {
                    const entry = offered.find((candidate) => candidate.key === pick);
                    if (entry) setAdding({ key: entry.key, name: entry.name, kind: entry.kind, targetKey: entry.targetKey, unitAmount: entry.unitAmount });
                  }}
                >
                  Add…
                </Button>
              </div>
            ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspaces</CardTitle>
          <CardDescription>These follow the plan and the add-ons above.</CardDescription>
        </CardHeader>
        <CardContent>
          {workspaces.length === 0 ? (
            <p className="text-sm text-muted-foreground">This user owns no workspace.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {workspaces.map((workspace) => (
                <li key={workspace.id}>{workspace.name}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <GrantAddonDialog
        userId={user.id}
        userName={user.name}
        addon={adding}
        onClose={() => setAdding(null)}
        onGranted={(addon) => {
          setAdding(null);
          setPick('');
          setMessage(`“${addon.name}” was added for ${user.name}.`);
        }}
      />

      {confirmingPlan && upgrade && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || setPlan.isPending ? undefined : setConfirmingPlan(false))}
          title={`Move ${user.name} to ${selectedName}?`}
          description="Every workspace this user owns moves to the plan: its features, channels, limits and credit. Credit the user already has is kept, and a smaller plan takes nothing back."
          confirmLabel="Set plan"
          isPending={setPlan.isPending}
          onConfirm={() =>
            setPlan.mutate(
              { userId: user.id, planSlug: selected },
              {
                onSuccess: () => {
                  setChoice(null);
                  setConfirmingPlan(false);
                  setMessage(`The plan is now ${selectedName}.`);
                },
              },
            )
          }
        >
          {setPlan.error ? <p role="alert" className="text-xs text-destructive">{apiErrorMessage(setPlan.error, 'The plan could not be changed.')}</p> : null}
        </ConfirmDialog>
      )}

      {removingAddon && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || revoke.isPending ? undefined : setRemoving(null))}
          title={`Remove “${removingAddon.name}” from ${user.name}?`}
          description="It stops at once in every workspace this user owns. The plan is not changed."
          confirmLabel="Remove"
          destructive
          isPending={revoke.isPending}
          onConfirm={() =>
            revoke.mutate(
              { userId: user.id, key: removingAddon.key },
              {
                onSuccess: () => {
                  setRemoving(null);
                  setMessage(`“${removingAddon.name}” was removed.`);
                },
              },
            )
          }
        >
          {revoke.error ? <p role="alert" className="text-xs text-destructive">{apiErrorMessage(revoke.error, 'The add-on could not be removed.')}</p> : null}
        </ConfirmDialog>
      )}
    </div>
  );
}
