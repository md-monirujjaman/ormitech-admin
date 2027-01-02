import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { useAddonCatalog, useRemoveCatalogItem, useSaveCatalogItem } from '../hooks';
import { FEATURE_LABELS, LIMIT_LABELS, featureLabel, limitLabel, unitText } from '../labels';
import type { AddonKind, CatalogInput, CatalogItem } from '../types';

interface Draft {
  key: string;
  name: string;
  description: string;
  kind: AddonKind;
  targetKey: string;
  unitAmount: string;
  priceUsd: string;
  priceBdt: string;
  durationDays: string;
  maxQuantity: string;
  enabled: boolean;
}

const GIB = 1024 ** 3;
const BLANK: Draft = { key: '', name: '', description: '', kind: 'feature', targetKey: 'lead_generation', unitAmount: '', priceUsd: '', priceBdt: '', durationDays: '30', maxQuantity: '1', enabled: true };

const toDraft = (item: CatalogItem): Draft => ({
  key: item.key,
  name: item.name,
  description: item.description,
  kind: item.kind,
  targetKey: item.targetKey,
  unitAmount: item.unitAmount === null ? '' : String(item.targetKey === 'storage_bytes' ? item.unitAmount / GIB : item.unitAmount),
  priceUsd: item.priceUsd ?? '',
  priceBdt: item.priceBdt == null ? '' : String(Number(item.priceBdt)),
  durationDays: String(item.durationDays ?? 30),
  maxQuantity: String(item.maxQuantity ?? 1),
  enabled: item.enabled,
});

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Add or change one add-on. A feature add-on switches a feature on; a limit add-on makes a limit bigger, by the unit amount for each unit. */
function EditDialog({ item, onClose }: { item: CatalogItem | 'new'; onClose: () => void }) {
  const save = useSaveCatalogItem();
  const isNew = item === 'new';
  const [draft, setDraft] = useState<Draft>(isNew ? BLANK : toDraft(item));
  const [problem, setProblem] = useState<string | undefined>();
  const locked = !isNew && item.accounts > 0;
  const set = <K extends keyof Draft>(field: K, value: Draft[K]) => setDraft((current) => ({ ...current, [field]: value }));

  useEffect(() => {
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = () => {
    const key = isNew ? slugify(draft.key || draft.name) : draft.key;
    if (draft.name.trim().length < 2) return setProblem('Give the add-on a name.');
    if (!key) return setProblem('Give the add-on a name or a key.');
    const body: CatalogInput = { kind: draft.kind, targetKey: draft.targetKey, name: draft.name.trim(), description: draft.description.trim(), enabled: draft.enabled };
    if (!isNew) body.sort = (item as CatalogItem).sort;
    if (draft.kind === 'limit') {
      const amount = draft.targetKey === 'storage_bytes' ? Math.round(Number(draft.unitAmount) * GIB) : Number(draft.unitAmount);
      if (!Number.isInteger(amount) || amount < 1)
        return setProblem(draft.targetKey === 'storage_bytes' ? 'What one unit gives is a number of GB, like 1 or 0.5.' : 'What one unit gives must be a whole number, 1 or more.');
      body.unitAmount = amount;
    }
    if (draft.priceUsd.trim()) {
      if (!/^\d+(\.\d{1,2})?$/.test(draft.priceUsd.trim())) return setProblem('The price is a number in USD, like 5 or 4.50.');
      body.priceUsd = draft.priceUsd.trim();
    } else {
      body.priceUsd = null;
    }
    if (draft.priceBdt.trim() && !/^[1-9]\d{0,6}$/.test(draft.priceBdt.trim())) return setProblem('The price in BDT is a whole number of taka, 1 or more.');
    body.priceBdt = draft.priceBdt.trim() || null;
    const days = Number(draft.durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 366) return setProblem('How long it lasts is a whole number of days, 1 to 366.');
    body.durationDays = days;
    const most = draft.kind === 'feature' ? 1 : Number(draft.maxQuantity);
    if (!Number.isInteger(most) || most < 1 || most > 1000) return setProblem('The most one order can buy is a whole number, 1 to 1000.');
    body.maxQuantity = most;
    setProblem(undefined);
    save.mutate({ key, body }, { onSuccess: onClose });
  };

  const targets = draft.kind === 'feature' ? Object.keys(FEATURE_LABELS) : Object.keys(LIMIT_LABELS);

  return (
    <Dialog open onOpenChange={(open) => (open || save.isPending ? undefined : onClose())}>
      <DialogContent className="max-w-lg p-6">
        <DialogHeader>
          <DialogTitle>{isNew ? 'New add-on' : `Edit “${(item as CatalogItem).name}”`}</DialogTitle>
          <DialogDescription>
            {locked ? 'Accounts already have this add-on, so its type cannot change. A new price, length or amount is used from the next order or renewal; what is already paid for stays as it was until it ends. Add-ons given by hand get a new amount at once.' : 'Its type is fixed once an account has it. Everything else can be changed at any time.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4 py-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="addon-name">Name</Label>
            <Input id="addon-name" value={draft.name} maxLength={80} onChange={(event) => set('name', event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addon-description">What it is (shown to customers)</Label>
            <Input id="addon-description" value={draft.description} maxLength={300} onChange={(event) => set('description', event.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="addon-kind">Type</Label>
              <select
                id="addon-kind"
                disabled={!isNew && locked}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={draft.kind}
                onChange={(event) => {
                  const kind = event.target.value as AddonKind;
                  setDraft((current) => ({ ...current, kind, targetKey: kind === 'feature' ? 'lead_generation' : 'products' }));
                }}
              >
                <option value="feature">Switches a feature on</option>
                <option value="limit">Makes a limit bigger</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addon-target">{draft.kind === 'feature' ? 'Feature' : 'Limit'}</Label>
              <select id="addon-target" disabled={locked} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.targetKey} onChange={(event) => set('targetKey', event.target.value)}>
                {targets.map((key) => (
                  <option key={key} value={key}>
                    {draft.kind === 'feature' ? featureLabel(key) : limitLabel(key)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {draft.kind === 'limit' && (
            <div className="space-y-1.5">
              <Label htmlFor="addon-unit">What one unit gives{draft.targetKey === 'storage_bytes' ? ' (in GB)' : ''}</Label>
              <Input id="addon-unit" inputMode="decimal" value={draft.unitAmount} className="w-40" onChange={(event) => set('unitAmount', event.target.value)} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="addon-price-bdt">Price in BDT</Label>
              <Input id="addon-price-bdt" inputMode="numeric" value={draft.priceBdt} onChange={(event) => set('priceBdt', event.target.value)} />
              <p className="text-xs text-muted-foreground">What customers pay for one. Empty: they can only ask for it.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addon-days">Lasts (days)</Label>
              <Input id="addon-days" inputMode="numeric" value={draft.durationDays} onChange={(event) => set('durationDays', event.target.value)} />
            </div>
            {draft.kind === 'limit' && (
              <div className="space-y-1.5">
                <Label htmlFor="addon-most">Most in one order</Label>
                <Input id="addon-most" inputMode="numeric" value={draft.maxQuantity} onChange={(event) => set('maxQuantity', event.target.value)} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="addon-price">Price in USD (optional)</Label>
              <Input id="addon-price" inputMode="decimal" value={draft.priceUsd} onChange={(event) => set('priceUsd', event.target.value)} />
              <p className="text-xs text-muted-foreground">Only shown, and only when there is no BDT price.</p>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.enabled} onChange={(event) => set('enabled', event.target.checked)} />
            Offered to customers (turn off to stop new orders and requests; accounts that have it keep it)
          </label>
          {(problem || save.error) && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {problem ?? apiErrorMessage(save.error, 'The add-on could not be saved.')}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save add-on'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The add-on catalogue: what an administrator can give a user on top of their plan. Changes here need no code change. */
export default function AddonCatalogPage() {
  const { can } = usePermissions();
  const canWrite = can('addons.write');
  const query = useAddonCatalog();
  const save = useSaveCatalogItem();
  const remove = useRemoveCatalogItem();
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null);
  const [removing, setRemoving] = useState<CatalogItem | null>(null);
  const items = query.data?.items;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add-ons"
        description="Customers with a plan buy an add-on that has a BDT price, and it turns on when the payment is confirmed. You can also give one by hand: open a user (Customers → Users → the user) and add it to them. An add-on is a feature the plan does not include, or more of a limit."
        showMockNotice={false}
        actions={
          canWrite && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="size-4" aria-hidden /> New add-on
            </Button>
          )
        }
      />
      {save.error ? <p role="alert" className="text-sm text-destructive">{apiErrorMessage(save.error, 'The add-on could not be changed.')}</p> : null}

      {query.isError && !items ? (
        <ErrorState title="Couldn't load the add-ons" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !items ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <EmptyState title="No add-ons yet" description="Make one, for example Lead generation, to offer it on top of a plan." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Add-on</TableHead>
                <TableHead>What it gives</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Lasts</TableHead>
                <TableHead className="text-right">Accounts</TableHead>
                <TableHead>Offered</TableHead>
                {canWrite && <TableHead className="w-48" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.key}>
                  <TableCell>
                    <p className="font-medium">{item.name}</p>
                    {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
                  </TableCell>
                  <TableCell>{item.kind === 'feature' ? featureLabel(item.targetKey) : `${unitText(item.targetKey, item.unitAmount)} per unit`}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.priceBdt != null ? `৳${Number(item.priceBdt).toLocaleString('en-US')}` : item.priceUsd ? `$${item.priceUsd}` : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.durationDays ?? 30} days</TableCell>
                  <TableCell className="text-right tabular-nums">{item.accounts}</TableCell>
                  <TableCell>
                    <Badge variant={item.enabled ? 'success' : 'secondary'}>{item.enabled ? 'Yes' : 'No'}</Badge>
                  </TableCell>
                  {canWrite && (
                    <TableCell className="space-x-2 text-right">
                      <Button type="button" size="sm" variant="outline" aria-label={`Edit ${item.name}`} onClick={() => { save.reset(); setEditing(item); }}>
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`${item.enabled ? 'Disable' : 'Enable'} ${item.name}`}
                        disabled={save.isPending}
                        onClick={() =>
                          save.mutate({ key: item.key, body: { kind: item.kind, targetKey: item.targetKey, name: item.name, description: item.description, ...(item.unitAmount !== null ? { unitAmount: item.unitAmount } : {}), priceUsd: item.priceUsd, priceBdt: item.priceBdt, durationDays: item.durationDays, maxQuantity: item.maxQuantity, enabled: !item.enabled, sort: item.sort } })
                        }
                      >
                        {item.enabled ? 'Disable' : 'Enable'}
                      </Button>
                      <Button type="button" size="sm" variant="outline" aria-label={`Remove ${item.name}`} onClick={() => { remove.reset(); setRemoving(item); }}>
                        Remove
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {editing && <EditDialog item={editing} onClose={() => setEditing(null)} />}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || remove.isPending ? undefined : setRemoving(null))}
          title={`Remove “${removing.name}”?`}
          description={removing.accounts > 0 ? `${removing.accounts} account(s) have it, so it cannot be removed. Remove it from them first, or turn it off instead.` : 'It is taken out of the catalogue. Nobody has it now.'}
          confirmLabel="Remove"
          destructive
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(removing.key, { onSuccess: () => setRemoving(null) })}
        >
          {remove.error ? <p role="alert" className="text-xs text-destructive">{apiErrorMessage(remove.error, 'The add-on could not be removed.')}</p> : null}
        </ConfirmDialog>
      )}
    </div>
  );
}
