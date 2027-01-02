import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { CreditBudgetCard } from './CreditBudgetCard';
import { useGrantAddon, useRevokeAddon, useSetUserPlan } from '../hooks';
import { FEATURE_LABELS, featureLabel, limitLabel, limitText, unitText } from '../labels';
import type { UserSubscription } from '../types';

const formatDate = (value: string) => new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60';

/**
 * One user's page body: who they are, their plan, what it includes, the add-ons on top of it and the workspaces that follow. This is the only
 * place a plan is set: the plan belongs to the user and every workspace they own follows it.
 */
export function PlanAndFeaturesPanel({ subscription, canWrite }: { subscription: UserSubscription; canWrite: boolean }) {
  const { user, plan, plans, addons, purchases = [], catalog, workspaces } = subscription;
  const setPlan = useSetUserPlan();
  const grant = useGrantAddon();
  const revoke = useRevokeAddon();
  const [choice, setChoice] = useState<string | null>(null);
  const [confirmingPlan, setConfirmingPlan] = useState(false);
  const [pick, setPick] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | undefined>();
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Free first, then the rest as the API lists them.
  const ordered = [...plans].sort((a, b) => Number(b.slug === 'free') - Number(a.slug === 'free'));
  const selected = choice ?? plan.slug;
  const current = plans.find((candidate) => candidate.slug === plan.slug);
  const selectedName = plans.find((candidate) => candidate.slug === selected)?.name ?? selected;
  const changed = selected !== plan.slug;

  const owned = new Set(addons.map((addon) => addon.key));
  const offered = catalog.filter((entry) => entry.enabled);
  const entry = offered.find((candidate) => candidate.key === pick);
  const removingAddon = addons.find((addon) => addon.key === removing);

  // Every feature the plan can switch on, shown with a check when this plan has it.
  const allFeatures = Array.from(new Set([...Object.keys(FEATURE_LABELS), ...(current?.features ?? [])]));

  const add = () => {
    if (!entry) return setProblem('Choose an add-on first.');
    const count = Number(quantity);
    if (entry.kind === 'limit' && (!Number.isInteger(count) || count < 1)) return setProblem('Quantity must be a whole number, 1 or more.');
    setProblem(undefined);
    grant.mutate(
      { userId: user.id, key: entry.key, quantity: entry.kind === 'limit' ? count : 1, reason: reason.trim() },
      {
        onSuccess: () => {
          setMessage(`“${entry.name}” was added for ${user.name}.`);
          setPick('');
          setQuantity('1');
          setReason('');
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      {message && (
        <p role="status" className="rounded-md border border-success/40 bg-success/10 p-3 text-sm">
          {message}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Name</p>
            <p className="font-medium">{user.name}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Email</p>
            <p className="font-medium">{user.email}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Current plan</CardTitle>
          <CardDescription>New users start on Free. Every workspace of this user follows the plan they are on.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-64 max-w-full space-y-1.5">
              <Label htmlFor="user-plan">Plan</Label>
              <select id="user-plan" disabled={!canWrite} className={selectClass} value={selected} onChange={(event) => setChoice(event.target.value)}>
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
                disabled={!changed || setPlan.isPending}
                onClick={() => {
                  setPlan.reset();
                  setConfirmingPlan(true);
                }}
              >
                Save plan
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Now on {plan.name}. To change what a plan includes, edit it on the Plans page.</p>
        </CardContent>
      </Card>

      <CreditBudgetCard userId={user.id} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What {plan.name} includes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <section aria-label="Included features" className="space-y-2">
            <h3 className="text-sm font-semibold">Features</h3>
            <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
              {allFeatures.map((key) => {
                const on = current?.features.includes(key) ?? false;
                return (
                  <li key={key} className={on ? 'flex items-center gap-2' : 'flex items-center gap-2 text-muted-foreground'}>
                    {on ? <Check className="size-4 text-success" aria-label="Included" /> : <Minus className="size-4" aria-label="Not included" />}
                    {featureLabel(key)}
                  </li>
                );
              })}
            </ul>
          </section>
          <section aria-label="Included limits" className="space-y-2">
            <h3 className="text-sm font-semibold">Limits</h3>
            {current && Object.keys(current.limits).length > 0 ? (
              <ul className="space-y-1.5 text-sm">
                {Object.entries(current.limits).map(([key, limit]) => (
                  <li key={key} className="flex justify-between gap-4 border-b border-border/60 pb-1.5">
                    <span>{limitLabel(key)}</span>
                    <span className="tabular-nums text-muted-foreground">{limitText(key, limit)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">This plan sets no limits.</p>
            )}
          </section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add-ons</CardTitle>
          <CardDescription>Something the plan does not include can be given to this user here, on top of the plan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {canWrite &&
            (offered.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border p-4">
                <p className="text-sm">No add-ons yet. Create them first.</p>
                <Button asChild variant="outline">
                  <Link to={ROUTES.addonCatalog}>Go to Add-ons</Link>
                </Button>
              </div>
            ) : (
              <form
                className="grid items-end gap-3 rounded-md border border-border p-4 md:grid-cols-[minmax(0,2fr)_auto_minmax(0,2fr)_auto]"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  add();
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="addon-pick">Add-on</Label>
                  <select
                    id="addon-pick"
                    className={selectClass}
                    value={pick}
                    onChange={(event) => {
                      setPick(event.target.value);
                      setQuantity('1');
                      setProblem(undefined);
                    }}
                  >
                    <option value="">Choose an add-on…</option>
                    {offered.map((item) => {
                      const included = item.includedInPlan;
                      const already = item.kind === 'feature' && owned.has(item.key);
                      return (
                        <option key={item.key} value={item.key} disabled={included || already}>
                          {item.name}
                          {item.priceUsd ? ` · $${item.priceUsd}` : ''}
                          {included ? ' — Included in plan' : already ? ' — Already added' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                {entry?.kind === 'limit' ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="addon-quantity">Quantity</Label>
                    <Input id="addon-quantity" inputMode="numeric" className="w-24" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                    <p className="text-xs text-muted-foreground">Each one adds {unitText(entry.targetKey, entry.unitAmount)}</p>
                  </div>
                ) : (
                  <div className="hidden md:block" />
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="addon-reason">Reason (kept in the audit log)</Label>
                  <Input id="addon-reason" autoComplete="off" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
                </div>
                <Button type="submit" disabled={!pick || grant.isPending}>
                  {grant.isPending ? 'Adding…' : 'Add to this user'}
                </Button>
                {(problem || grant.error) && (
                  <p role="alert" className="text-xs text-destructive md:col-span-4">
                    {problem ?? apiErrorMessage(grant.error, 'The add-on could not be added.')}
                  </p>
                )}
              </form>
            ))}

          {addons.length === 0 ? (
            <p className="text-sm text-muted-foreground">This user has no add-ons.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Add-on</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Reason</TableHead>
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
          {purchases.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium">Paid add-ons</h3>
              <p className="text-xs text-muted-foreground">Bought by the user. Each one ends by itself when it is not renewed.</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Add-on</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>Until</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchases.map((purchase) => (
                    <TableRow key={purchase.id}>
                      <TableCell className="font-medium">{purchase.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{purchase.quantity}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(purchase.periodStart)}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(purchase.periodEnd)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspaces of this user</CardTitle>
          <CardDescription>They follow the plan and the add-ons above.</CardDescription>
        </CardHeader>
        <CardContent>
          {workspaces.length === 0 ? (
            <p className="text-sm text-muted-foreground">This user owns no workspace.</p>
          ) : (
            <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
              {workspaces.map((workspace) => (
                <li key={workspace.id} className="rounded-md border border-border px-3 py-2">
                  {workspace.name}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {confirmingPlan && changed && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || setPlan.isPending ? undefined : setConfirmingPlan(false))}
          title={`Move ${user.name} to ${selectedName}?`}
          description="Every workspace this user owns moves to the plan: its features, channels, limits and credit. Credit the user already has is kept, and a smaller plan takes nothing back."
          confirmLabel="Save plan"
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
