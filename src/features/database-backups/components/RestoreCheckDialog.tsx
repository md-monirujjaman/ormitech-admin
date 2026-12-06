import { useEffect, useState } from 'react';
import { fromLocalInput, toLocalInput } from '@/features/announcements/schedule';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiErrorMessage } from '@/lib/apiError';
import { TARGET_LABEL } from '../format';
import type { RestoreCheckInput, RestoreTarget } from '../types';

import { blank, restoreCheckProblem, type Form } from '../restoreForm';
export function RestoreCheckDialog({
  open,
  onOpenChange,
  isPending,
  error,
  suggestedTakenAt,
  suggestedRef,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  error: unknown;
  suggestedTakenAt: string | null;
  suggestedRef: string | null;
  onSubmit: (input: RestoreCheckInput) => void;
}) {
  const [form, setForm] = useState<Form>(blank());

  useEffect(() => {
    if (open) setForm({ ...blank(), takenAt: suggestedTakenAt ? toLocalInput(suggestedTakenAt) : '', ref: suggestedRef ?? '' });
  }, [open, suggestedTakenAt, suggestedRef]);

  const problem = restoreCheckProblem(form);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record a restore test</DialogTitle>
          <DialogDescription>
            Restore a backup into a throwaway database, check it, then record what happened here. This only writes a log entry; it does not touch any database. Never restore onto the live database.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (problem) return;
            onSubmit({ backupTakenAt: fromLocalInput(form.takenAt)!, ...(form.ref.trim() ? { backupRef: form.ref.trim() } : {}), target: form.target, result: form.result, ...(form.notes.trim() ? { notes: form.notes.trim() } : {}) });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="restore-taken">Backup taken at</Label>
            <Input id="restore-taken" type="datetime-local" className="w-64" value={form.takenAt} onChange={(event) => set('takenAt', event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="restore-ref">Backup file (optional)</Label>
            <Input id="restore-ref" maxLength={200} value={form.ref} onChange={(event) => set('ref', event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="restore-target">Restored into</Label>
            <select id="restore-target" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.target} onChange={(event) => set('target', event.target.value as RestoreTarget)}>
              {Object.entries(TARGET_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Result</legend>
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="restore-result" checked={form.result === 'success'} onChange={() => set('result', 'success')} /> It restored and the data checked out
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="restore-result" checked={form.result === 'failed'} onChange={() => set('result', 'failed')} /> It failed
              </label>
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="restore-notes">What you checked, or what went wrong</Label>
            <Textarea id="restore-notes" rows={3} maxLength={2000} value={form.notes} placeholder="For example: row counts for users, organizations and messages matched; ormitech_app could log in." onChange={(event) => set('notes', event.target.value)} />
          </div>
          {(problem && (form.takenAt || form.notes)) || error != null ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error != null ? apiErrorMessage(error, 'The test could not be recorded.') : problem}</p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || problem !== null}>
              {isPending ? 'Recording…' : 'Record test'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
