import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { apiErrorMessage } from '@/lib/apiError';
import { usePermissions } from '@/hooks/usePermissions';
import { blankFlag, flagProblem, formFromFlag, namedWorkspacesOnly, opensToEveryone, parseWorkspaces, toFlagInput, type FlagForm } from '../flagForm';
import type { FeatureFlag, FeatureFlagInput } from '../types';
import { WorkspacePicker } from './WorkspacePicker';

export function FeatureFlagDialog({
  open,
  onOpenChange,
  editing,
  isPending,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: FeatureFlag | null;
  isPending: boolean;
  error: unknown;
  onSubmit: (input: FeatureFlagInput) => void;
}) {
  const [form, setForm] = useState<FlagForm>(blankFlag());
  const { can } = usePermissions();
  const isNew = editing === null;

  useEffect(() => {
    if (open) setForm(editing ? formFromFlag(editing) : blankFlag());
  }, [open, editing]);

  const problem = flagProblem(form, isNew);
  const set = <K extends keyof FlagForm>(key: K, value: FlagForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const workspaceIds = parseWorkspaces(form.workspaces);
  const namedOnly = namedWorkspacesOnly(form.key);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isNew ? 'New feature flag' : `Edit ${editing.key}`}</DialogTitle>
          <DialogDescription>A flag is read by the platform when it decides whether a feature applies to a workspace. Changes take effect within seconds.</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!problem) onSubmit(toFlagInput(form, isNew));
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="flag-key">Key</Label>
            <Input id="flag-key" value={form.key} disabled={!isNew} maxLength={64} placeholder="new-inbox" onChange={(event) => set('key', event.target.value)} autoFocus={isNew} />
            <p className="text-xs text-muted-foreground">{isNew ? 'This is what the code asks for. It cannot be changed later.' : 'The key cannot be changed.'}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="flag-description">Description</Label>
            <Textarea id="flag-description" rows={2} maxLength={300} value={form.description} placeholder="What it turns on, and why it is behind a flag." onChange={(event) => set('description', event.target.value)} />
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <span>
              <span className="block text-sm font-medium">Switched on</span>
              <span className="block text-xs text-muted-foreground">While off, the flag applies to no one, whatever the rules below say.</span>
            </span>
            <Switch checked={form.enabled} onCheckedChange={(enabled) => set('enabled', enabled)} aria-label="Switched on" />
          </label>

          <fieldset className="space-y-3 rounded-lg border border-border p-3">
            <legend className="px-1 text-xs font-medium text-muted-foreground">Who it applies to when on</legend>
            <p className="text-xs text-muted-foreground">
              {namedOnly
                ? 'This flag only applies to the workspaces named here. With none named, no workspace has it.'
                : 'Leave both empty for everyone. With both, a workspace is in if it is named or falls in the percentage.'}
            </p>
            {!namedOnly && (
              <div className="space-y-1.5">
                <Label htmlFor="flag-percentage">Share of workspaces (%)</Label>
                <Input id="flag-percentage" inputMode="numeric" className="w-28" placeholder="all" value={form.percentage} onChange={(event) => set('percentage', event.target.value)} />
                <p className="text-xs text-muted-foreground">A workspace stays in or out: it is picked by a fixed hash, not at random on each request.</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="flag-workspaces">Named workspaces ({workspaceIds.length})</Label>
              {open && can('organizations.read') && <WorkspacePicker ids={workspaceIds} onChange={(ids) => set('workspaces', ids.join('\n'))} />}
              <Textarea id="flag-workspaces" rows={3} className="font-mono text-xs" placeholder="One workspace id per line" value={form.workspaces} onChange={(event) => set('workspaces', event.target.value)} />
            </div>
          </fieldset>

          {opensToEveryone(form, editing) && (
            <p role="alert" className="rounded-md bg-warning/10 px-3 py-2 text-xs text-foreground">
              No workspace is named any more, so saving gives this to every workspace. To give it to no one, switch the flag off instead.
            </p>
          )}

          {(problem && (form.key || !isNew)) || error != null ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error != null ? apiErrorMessage(error, 'The flag could not be saved.') : problem}</p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || problem !== null}>
              {isPending ? 'Saving…' : isNew ? 'Create flag' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
