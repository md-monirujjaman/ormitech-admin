import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LoadFailed } from '@/features/ai-catalog/components/LoadFailed';
import { apiErrorMessage } from '@/lib/apiError';
import { creditSystemApi } from '../creditSystemApi';
import { formatUsd, formatWhen, NOT_AVAILABLE } from '../format';
import { useRemoveLimits, useSaveLimits, useWorkspaceLimits } from '../hooks';
import { fieldErrors, LIMIT_FIELDS, limitsSchema, type LimitsForm } from '../schemas';
import type { LimitsInput, WorkspaceHit, WorkspaceLimits } from '../types';
import { Notice, Problem, type NoticeState } from './shared';

const EMPTY: LimitsForm = { budgetUsd: '', maxSpendUsd: '', monthlyLimitUsd: '', dailyLimitUsd: '', perTurnLimitUsd: '' };

const toForm = (limits: WorkspaceLimits): LimitsForm => ({
  budgetUsd: limits.budgetUsd ?? '',
  maxSpendUsd: limits.maxSpendUsd ?? '',
  monthlyLimitUsd: limits.monthlyLimitUsd ?? '',
  dailyLimitUsd: limits.dailyLimitUsd ?? '',
  perTurnLimitUsd: limits.perTurnLimitUsd ?? '',
});

/** Sets or changes the spending caps of one workspace. A new one is picked by searching its name or ID, so nobody has to copy an ID by hand. */
function LimitsDialog({ open, existing, onOpenChange, isPending, error, onSubmit }: { open: boolean; existing: WorkspaceLimits | null; onOpenChange: (open: boolean) => void; isPending: boolean; error: unknown; onSubmit: (organizationId: string, input: LimitsInput) => void }) {
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const [term, setTerm] = useState('');
  const [hits, setHits] = useState<WorkspaceHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchProblem, setSearchProblem] = useState<string | undefined>();
  const [values, setValues] = useState<LimitsForm>(EMPTY);
  const [problems, setProblems] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setPicked(existing ? { id: existing.organizationId, name: existing.name } : null);
    setTerm('');
    setHits(null);
    setSearchProblem(undefined);
    setValues(existing ? toForm(existing) : EMPTY);
    setProblems({});
  }, [open, existing]);

  const search = async () => {
    const q = term.trim();
    if (q.length < 2) return setSearchProblem('Type at least 2 letters of the workspace name');
    setSearchProblem(undefined);
    setSearching(true);
    try {
      setHits(await creditSystemApi.searchWorkspaces(q));
    } catch (failure) {
      setSearchProblem(apiErrorMessage(failure, 'The search failed.'));
      setHits(null);
    } finally {
      setSearching(false);
    }
  };

  const submit = () => {
    const limits = limitsSchema.safeParse(values);
    const found: Record<string, string> = {};
    if (!picked) found.organizationId = 'Choose the workspace first';
    if (!limits.success) Object.assign(found, fieldErrors(limits.error));
    setProblems(found);
    if (!picked || !limits.success) return;
    const pick = (value: string) => (value === '' ? null : value);
    onSubmit(picked.id.toLowerCase(), {
      expectedVersion: existing?.version ?? null,
      budgetUsd: pick(limits.data.budgetUsd),
      maxSpendUsd: pick(limits.data.maxSpendUsd),
      monthlyLimitUsd: pick(limits.data.monthlyLimitUsd),
      dailyLimitUsd: pick(limits.data.dailyLimitUsd),
      perTurnLimitUsd: pick(limits.data.perTurnLimitUsd),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? `Spending limits for ${existing.name}` : 'Add spending limits'}</DialogTitle>
          <DialogDescription>Fill in only the limits you want, in US dollars. Leave the rest empty. Nothing is blocked by these yet: they are kept so you can compare them with real use.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="limits-workspace">Workspace</Label>
            {picked ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm">
                <span className="font-medium">{picked.name}</span>
                {!existing && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(null)}>
                    Change
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input id="limits-workspace" value={term} autoComplete="off" aria-describedby="limits-workspace-help" onChange={(event) => setTerm(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void search(); } }} />
                  <Button type="button" variant="outline" disabled={searching} onClick={() => void search()}>
                    <Search className="size-4" aria-hidden /> Find
                  </Button>
                </div>
                <p id="limits-workspace-help" className="text-xs text-muted-foreground">Type the workspace name (or its ID), then press Find.</p>
                <Problem>{searchProblem}</Problem>
                {hits !== null && hits.length === 0 && <p className="text-sm text-muted-foreground">No workspace found.</p>}
                {hits !== null && hits.length > 0 && (
                  <ul className="divide-y divide-border rounded-md border border-border" aria-label="Workspaces found">
                    {hits.map((hit) => (
                      <li key={hit.id}>
                        <button type="button" className="flex w-full items-center justify-between gap-3 p-2 text-left text-sm hover:bg-muted/50" onClick={() => { setPicked({ id: hit.id, name: hit.name }); setHits(null); }}>
                          <span className="font-medium">{hit.name}</span>
                          <Badge variant="outline">{hit.plan}</Badge>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            <Problem>{problems.organizationId}</Problem>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {LIMIT_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <Label htmlFor={`limit-${field.key}`}>{field.label}</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden>$</span>
                  <Input id={`limit-${field.key}`} className="pl-7" value={values[field.key]} inputMode="decimal" autoComplete="off" onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} />
                </div>
                {problems[field.key] ? <Problem>{problems[field.key]}</Problem> : <p className="text-xs text-muted-foreground">{field.hint}</p>}
              </div>
            ))}
          </div>
          {error ? <Problem>{apiErrorMessage(error, 'The limits could not be saved.')}</Problem> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving…' : 'Save limits'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** What each workspace may spend. Stored and shown with what it has used (in verified USD once the cost unit is verified; otherwise Not available). */
export function LimitsTab({ canWrite }: { canWrite: boolean }) {
  const query = useWorkspaceLimits();
  const save = useSaveLimits();
  const remove = useRemoveLimits();
  const [editing, setEditing] = useState<{ existing: WorkspaceLimits | null } | null>(null);
  const [removing, setRemoving] = useState<WorkspaceLimits | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  if (query.isError) return <LoadFailed error={query.error} what="the workspace limits" onRetry={() => void query.refetch()} />;
  if (query.isLoading || !query.data) return <Skeleton className="h-64 w-full" />;
  const data = query.data;
  const cell = (value: string | null) => (value === null ? <span className="text-muted-foreground">Not set</span> : formatUsd(value));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>Workspace spending limits</CardTitle>
            <CardDescription>Optional dollar caps for one workspace. Credits are what the AI really spends from; these caps only record how much you are comfortable with. Smaller caps must stay inside bigger ones: per reply, then per day, then per month, then the maximum.</CardDescription>
          </div>
          {canWrite && (
            <Button type="button" onClick={() => { save.reset(); setEditing({ existing: null }); }}>
              <Plus className="size-4" aria-hidden /> Add limits
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">Saved for reference: nothing is blocked yet</Badge>
          {!data.spendAvailable && <Badge variant="warning">Usage {NOT_AVAILABLE}: the cost unit is not verified</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Notice notice={notice} onDismiss={() => setNotice(null)} />
        {data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No workspace has limits. You do not need any: credits already stop a workspace that runs out. Add limits only if you want a dollar cap on top.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workspace</TableHead>
                <TableHead>Budget</TableHead>
                <TableHead>Most ever</TableHead>
                <TableHead>Per month</TableHead>
                <TableHead>Per day</TableHead>
                <TableHead>Per reply</TableHead>
                <TableHead>Used: today / month / all</TableHead>
                <TableHead>Changed</TableHead>
                {canWrite && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((row) => (
                <TableRow key={row.organizationId}>
                  <TableCell>
                    <p className="font-medium">{row.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{row.organizationId.slice(0, 8)}…</p>
                  </TableCell>
                  <TableCell>{cell(row.budgetUsd)}</TableCell>
                  <TableCell>{cell(row.maxSpendUsd)}</TableCell>
                  <TableCell>{cell(row.monthlyLimitUsd)}</TableCell>
                  <TableCell>{cell(row.dailyLimitUsd)}</TableCell>
                  <TableCell>{cell(row.perTurnLimitUsd)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{row.spend ? `${formatUsd(row.spend.today)} / ${formatUsd(row.spend.month)} / ${formatUsd(row.spend.total)}` : <span className="text-muted-foreground">{NOT_AVAILABLE}</span>}</TableCell>
                  <TableCell className="text-xs">{formatWhen(row.updatedAt)}</TableCell>
                  {canWrite && (
                    <TableCell>
                      <div className="flex gap-1">
                        <Button type="button" variant="ghost" size="icon" aria-label={`Edit the limits of ${row.name}`} onClick={() => { save.reset(); setEditing({ existing: row }); }}>
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove the limits of ${row.name}`} onClick={() => { remove.reset(); setRemoving(row); }}>
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <LimitsDialog
        open={editing !== null}
        existing={editing?.existing ?? null}
        onOpenChange={(open) => (open || save.isPending ? undefined : setEditing(null))}
        isPending={save.isPending}
        error={save.error}
        onSubmit={(organizationId, limits) =>
          save.mutate(
            { organizationId, limits },
            {
              onSuccess: () => {
                setEditing(null);
                setNotice({ message: 'The limits were saved.', tone: 'success' });
              },
            },
          )
        }
      />

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || remove.isPending ? undefined : setRemoving(null))}
          title={`Remove the limits of ${removing.name}?`}
          description="The workspace has no budget or spending limit afterwards. The change is recorded in the audit log."
          confirmLabel="Remove limits"
          destructive
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(removing.organizationId, { onSuccess: () => { setRemoving(null); setNotice({ message: 'The limits were removed.', tone: 'success' }); } })}
        >
          {remove.error ? <Problem>{apiErrorMessage(remove.error, 'The limits could not be removed.')}</Problem> : null}
        </ConfirmDialog>
      )}
    </Card>
  );
}
