import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { useDocRevision, useDocRevisions, useRestoreRevision } from '../hooks';
import type { DocPage } from '../types';
import { MarkdownPreview } from './MarkdownPreview';

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Every version of a page that has been public. Restoring one puts it in the draft; the site changes only on publish. */
export function HistoryDialog({
  pageId,
  open,
  onOpenChange,
  canRestore,
  dirty,
  onRestored,
}: {
  pageId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canRestore: boolean;
  /** Restoring replaces what is typed but not saved, so it asks first. */
  dirty: boolean;
  onRestored: (page: DocPage) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const revisions = useDocRevisions(pageId, open);
  const revision = useDocRevision(pageId, open ? selected : null);
  const restore = useRestoreRevision();

  const restoreSelected = async () => {
    if (!selected) return;
    if (dirty && !window.confirm('Restoring replaces your unsaved changes. Continue?')) return;
    try {
      onRestored(await restore.mutateAsync({ id: pageId, revisionId: selected }));
      onOpenChange(false);
    } catch {
      // Shown below.
    }
  };

  const failure = revisions.error ?? revision.error ?? restore.error;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>History</DialogTitle>
          <DialogDescription>A version is kept each time the page is published.</DialogDescription>
        </DialogHeader>

        {revisions.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : revisions.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">This page has not been published yet.</p>
        ) : (
          <ul className="space-y-1">
            {revisions.data?.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-pressed={selected === entry.id}
                  onClick={() => setSelected(entry.id)}
                  className={`flex w-full flex-wrap items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60 ${selected === entry.id ? 'bg-primary/10' : ''}`}
                >
                  <span className="font-medium">Revision {entry.number}</span>
                  <span className="truncate">{entry.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {when(entry.createdAt)}
                    {entry.createdByName ? ` · ${entry.createdByName}` : ''}
                  </span>
                  {entry.current && <Badge variant="success">On the site</Badge>}
                </button>
              </li>
            ))}
          </ul>
        )}

        {revision.data && (
          <div className="space-y-3">
            <div className="max-h-80 overflow-y-auto rounded-md border border-border p-4">
              <h2 className="mb-1 text-xl font-semibold">{revision.data.title}</h2>
              <MarkdownPreview source={revision.data.content} />
            </div>
            {canRestore && (
              <Button size="sm" disabled={restore.isPending} onClick={restoreSelected}>
                {restore.isPending ? 'Restoring…' : `Restore revision ${revision.data.number} to the draft`}
              </Button>
            )}
          </div>
        )}

        {failure != null && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {apiErrorMessage(failure, 'The OrmiTech API refused the request.')}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
