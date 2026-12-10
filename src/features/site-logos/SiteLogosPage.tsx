import { ArrowLeft, ArrowRight, Eye, EyeOff, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { siteLogosApi, type SiteLogo } from './siteLogosApi';

const KEY = ['site-logos'] as const;

/**
 * The logos in the website's "Trusted by" strip. Upload a PNG, JPEG or WebP (up to 2 MB), put them in order, hide one for a while,
 * or delete it: a delete is permanent and removes the file from storage too. The website refreshes about a minute after a change.
 */
export default function SiteLogosPage() {
  const { can } = usePermissions();
  const canWrite = can('blog.write');
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SiteLogo | null>(null);
  const query = useQuery({ queryKey: KEY, queryFn: siteLogosApi.list });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const fail = (error: unknown) => setMessage(apiErrorMessage(error, 'The change was refused.'));

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) await siteLogosApi.upload(file, file.name.replace(/\.[^.]+$/, '').slice(0, 80));
    },
    onSuccess: () => { setMessage(null); return refresh(); },
    onError: fail,
  });
  const update = useMutation({ mutationFn: (args: { id: string; patch: { label?: string; sortOrder?: number; active?: boolean } }) => siteLogosApi.update(args.id, args.patch), onSuccess: refresh, onError: fail });
  const remove = useMutation({ mutationFn: (id: string) => siteLogosApi.remove(id), onSuccess: () => { setDeleting(null); return refresh(); }, onError: fail });

  const items = query.data ?? [];
  /** Swap the place of two neighbours by giving each the other's position (positions are renumbered so ties cannot happen). */
  const move = async (index: number, delta: -1 | 1) => {
    const other = items[index + delta];
    const current = items[index];
    if (!other || !current) return;
    await Promise.all([siteLogosApi.update(current.id, { sortOrder: index + delta + 1 }), siteLogosApi.update(other.id, { sortOrder: index + 1 })]).catch(fail);
    await refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trusted by logos"
        description="The logos shown in the website's Trusted by strip. A deleted logo is removed from storage for good."
        showMockNotice={false}
        actions={
          canWrite && (
            <>
              <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) upload.mutate(files); }} />
              <Button onClick={() => input.current?.click()} disabled={upload.isPending}>
                <ImagePlus className="size-4" aria-hidden />
                {upload.isPending ? 'Uploading…' : 'Upload logos'}
              </Button>
            </>
          )
        }
      />
      {message && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{message}</p>}

      {query.isError ? (
        <ErrorState title="Couldn't load the logos" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : items.length === 0 ? (
        <EmptyState icon={ImagePlus} title="No logos yet" description="Until you upload some, the website shows its built-in placeholder marks." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((logo, index) => (
            <Card key={logo.id} className="space-y-3 p-3">
              <div className="flex h-24 items-center justify-center rounded-lg border border-border bg-muted/30 p-3">
                <img src={logo.url} alt={logo.label || 'Logo'} className={`max-h-full max-w-full object-contain ${logo.active ? '' : 'opacity-40'}`} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium">{logo.label || 'Untitled'}</p>
                {!logo.active && <Badge variant="secondary">Hidden</Badge>}
              </div>
              {canWrite && (
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button size="icon" variant="outline" aria-label="Move earlier" disabled={index === 0} onClick={() => move(index, -1)}><ArrowLeft className="size-4" /></Button>
                    <Button size="icon" variant="outline" aria-label="Move later" disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowRight className="size-4" /></Button>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="outline" aria-label={logo.active ? 'Hide on the website' : 'Show on the website'} onClick={() => update.mutate({ id: logo.id, patch: { active: !logo.active } })}>
                      {logo.active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                    <Button size="icon" variant="outline" aria-label="Delete logo" onClick={() => setDeleting(logo)}><Trash2 className="size-4 text-destructive" /></Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this logo?"
        description="It disappears from the website and the file is permanently removed from storage. This cannot be undone."
        confirmLabel="Delete forever"
        destructive
        isPending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
