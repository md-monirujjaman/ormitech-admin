import { Flag, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { FeatureFlagDialog } from '../components/FeatureFlagDialog';
import { describeRollout } from '../flagForm';
import { useCreateFlag, useFeatureFlags, useRemoveFlag, useUpdateFlag } from '../hooks';
import type { FeatureFlag } from '../types';

/**
 * Platform feature flags: switches the platform reads to ship a feature dark or roll it out to some workspaces first. Code asks for a flag by key;
 * a flag that does not exist is off. This is not Features & Limits, which sets what a plan includes.
 */
export default function FeatureFlagsPage() {
  const { can } = usePermissions();
  const canWrite = can('feature_flags.write');
  const query = useFeatureFlags();
  const create = useCreateFlag();
  const update = useUpdateFlag();
  const remove = useRemoveFlag();

  const [dialog, setDialog] = useState<{ editing: FeatureFlag | null } | null>(null);
  const [deleting, setDeleting] = useState<FeatureFlag | null>(null);
  const flags = query.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feature Flags"
        description="Switches the platform reads to ship a feature dark or roll it out to some workspaces first. What a plan includes is set in Plans & Pricing, Features."
        showMockNotice={false}
        actions={
          canWrite && (
            <Button
              onClick={() => {
                create.reset();
                setDialog({ editing: null });
              }}
            >
              <Plus className="size-4" aria-hidden />
              New flag
            </Button>
          )
        }
      />

      {query.isError ? (
        <ErrorState title="Couldn't load feature flags" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : flags.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No feature flags yet"
          description={canWrite ? 'Add a flag when a feature should go live for some workspaces before others. A flag does nothing until the platform code asks for its key.' : 'No flags have been created.'}
        />
      ) : (
        <div className="grid gap-3">
          {flags.map((flag) => (
            <Card key={flag.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-muted px-1.5 py-0.5 text-sm font-semibold">{flag.key}</code>
                  <Badge variant={flag.enabled ? 'success' : 'outline'}>{flag.enabled ? 'On' : 'Off'}</Badge>
                </div>
                {flag.description && <p className="mt-1 text-sm text-muted-foreground">{flag.description}</p>}
                <p className="mt-1 text-xs text-muted-foreground">Applies to: {describeRollout(flag)}</p>
              </div>
              {canWrite && (
                <div className="flex items-center gap-3">
                  <Switch
                    checked={flag.enabled}
                    disabled={update.isPending}
                    aria-label={`${flag.enabled ? 'Switch off' : 'Switch on'} ${flag.key}`}
                    onCheckedChange={(enabled) => update.mutate({ id: flag.id, input: { enabled } })}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      update.reset();
                      setDialog({ editing: flag });
                    }}
                  >
                    <Pencil className="size-4" aria-hidden />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      remove.reset();
                      setDeleting(flag);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    Delete
                  </Button>
                </div>
              )}
            </Card>
          ))}
          {update.error != null && !dialog && <p className="text-xs text-destructive">{apiErrorMessage(update.error, 'The change could not be saved.')}</p>}
        </div>
      )}

      <FeatureFlagDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        editing={dialog?.editing ?? null}
        isPending={create.isPending || update.isPending}
        error={dialog?.editing ? update.error : create.error}
        onSubmit={async (input) => {
          try {
            if (dialog?.editing) await update.mutateAsync({ id: dialog.editing.id, input });
            else await create.mutateAsync(input);
            setDialog(null);
          } catch {
            // Shown inside the dialog.
          }
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete feature flag"
        description={deleting ? `“${deleting.key}” will be deleted. Code that still asks for it will find it off, so make sure nothing relies on it being on. This cannot be undone.` : ''}
        confirmLabel="Delete"
        destructive
        isPending={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await remove.mutateAsync(deleting.id);
            setDeleting(null);
          } catch {
            // Shown below.
          }
        }}
      >
        {remove.error != null && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{apiErrorMessage(remove.error, 'The OrmiTech API refused the deletion.')}</p>}
      </ConfirmDialog>
    </div>
  );
}
