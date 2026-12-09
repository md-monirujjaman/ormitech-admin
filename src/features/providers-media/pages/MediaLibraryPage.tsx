import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { providersMediaApi } from '../api';
import { useDeleteMedia, useMedia, useMediaDetail } from '../hooks';
import type { MediaFilters } from '../types';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
const KINDS = ['image', 'pdf', 'document', 'spreadsheet', 'audio', 'video', 'archive', 'text'];
const CATEGORIES = ['knowledge_base', 'product_image', 'product_document', 'message_attachment', 'business_asset', 'other'];
const EMPTY: MediaFilters = { search: '', kind: '', category: '', scan: '', from: '', to: '', page: 1 };

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function Preview({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let revoked: string | null = null;
    let cancelled = false;
    providersMediaApi
      .mediaPreview(id)
      .then((blob) => {
        if (cancelled) return;
        revoked = URL.createObjectURL(blob);
        setUrl(revoked);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [id]);
  if (failed) return <p className="text-xs text-muted-foreground">The preview could not be loaded.</p>;
  if (!url) return <p className="text-xs text-muted-foreground">Loading preview…</p>;
  return <img src={url} alt="Preview" className="max-h-64 max-w-full rounded border border-border object-contain" />;
}

/**
 * Every file stored for every workspace, from the existing File storage: search, filter, details, an image preview, and deletion that is refused while
 * anything uses the file. No bucket, key or address is shown (only the path inside storage). Nothing in use can be deleted from here.
 */
export default function MediaLibraryPage() {
  const { can } = usePermissions();
  const canDelete = can('settings.write');
  const [filters, setFilters] = useState<MediaFilters>(EMPTY);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const query = useMedia(filters);
  const detail = useMediaDetail(selected);
  const remove = useDeleteMedia();
  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const set = (patch: Partial<MediaFilters>) => setFilters((current) => ({ ...current, ...patch, page: patch.page ?? 1 }));

  async function destroy() {
    if (!detail.data) return;
    setError(null);
    try {
      await remove.mutateAsync({ id: detail.data.id, confirmName: confirm });
      setSelected(null);
      setConfirm('');
    } catch (failure) {
      setError(apiErrorMessage(failure, 'The file could not be deleted.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Media Library" description="Every uploaded file across workspaces. Look, filter, preview and, when nothing uses a file, delete it." />
      <Card className="flex flex-wrap items-end gap-2 p-4">
        <input aria-label="Search by name" placeholder="Search by name" className={`${INPUT} w-56`} value={filters.search} onChange={(event) => set({ search: event.target.value })} />
        <select aria-label="Type" className={INPUT} value={filters.kind} onChange={(event) => set({ kind: event.target.value })}>
          <option value="">Any type</option>
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind}
            </option>
          ))}
        </select>
        <select aria-label="Category" className={INPUT} value={filters.category} onChange={(event) => set({ category: event.target.value })}>
          <option value="">Any category</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select aria-label="Scan result" className={INPUT} value={filters.scan} onChange={(event) => set({ scan: event.target.value })}>
          <option value="">Any scan result</option>
          {['clean', 'pending', 'infected', 'failed', 'too_large'].map((scan) => (
            <option key={scan} value={scan}>
              {scan.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <input aria-label="From date" type="date" className={INPUT} value={filters.from} onChange={(event) => set({ from: event.target.value })} />
        <input aria-label="To date" type="date" className={INPUT} value={filters.to} onChange={(event) => set({ to: event.target.value })} />
        <Button size="sm" variant="ghost" onClick={() => setFilters(EMPTY)}>
          Clear
        </Button>
      </Card>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load the media" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No files match.</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Scan</TableHead>
                <TableHead>Uploaded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.id} className={selected === item.id ? 'bg-muted/50' : undefined}>
                  <TableCell>
                    <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => { setSelected(item.id); setConfirm(''); setError(null); }}>
                      {item.name}
                    </button>
                  </TableCell>
                  <TableCell className="text-xs">{item.organizationName}</TableCell>
                  <TableCell className="text-xs">
                    {item.kind} · {item.category.replace(/_/g, ' ')}
                  </TableCell>
                  <TableCell className="text-xs">{formatBytes(item.sizeBytes)}</TableCell>
                  <TableCell>
                    <Badge variant={item.scanStatus === 'clean' ? 'success' : item.scanStatus === 'infected' ? 'destructive' : 'outline'}>{item.scanStatus.replace(/_/g, ' ')}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{new Date(item.createdAt).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center gap-3 text-sm">
            <Button size="sm" variant="outline" disabled={filters.page <= 1} onClick={() => set({ page: filters.page - 1 })}>
              Previous
            </Button>
            <span>
              Page {data.page} of {pages} · {data.total} files
            </span>
            <Button size="sm" variant="outline" disabled={filters.page >= pages} onClick={() => set({ page: filters.page + 1 })}>
              Next
            </Button>
          </div>
        </>
      )}

      {selected && (
        <Card className="space-y-3 p-5" aria-label="File details">
          {detail.isError ? (
            <p role="alert" className="text-sm text-destructive">{apiErrorMessage(detail.error, 'The details could not be loaded.')}</p>
          ) : !detail.data ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-medium">{detail.data.name}</h2>
                <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                  Close
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {detail.data.organizationName} · {detail.data.mimeType} · {formatBytes(detail.data.sizeBytes)} · stored in {detail.data.storage.provider ?? 'storage'} at <code>{detail.data.storage.path}</code>
              </p>
              {detail.data.previewable && <Preview id={detail.data.id} />}
              <div>
                <h3 className="text-xs font-medium">Used by</h3>
                {detail.data.references.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nothing uses this file.</p>
                ) : (
                  <ul className="list-disc pl-5 text-xs">
                    {detail.data.references.map((reference, index) => (
                      <li key={`${reference.type}-${index}`}>
                        {reference.type}: {reference.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {canDelete &&
                (detail.data.canDelete ? (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs">Deleting removes the file from storage and cannot be undone. Type the file name to confirm.</p>
                    <div className="flex flex-wrap gap-2">
                      <input aria-label="Type the file name to confirm" className={`${INPUT} w-72`} value={confirm} onChange={(event) => setConfirm(event.target.value)} />
                      <Button size="sm" variant="outline" disabled={confirm !== detail.data.name || remove.isPending} onClick={() => void destroy()}>
                        Delete file
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="border-t border-border pt-3 text-xs text-muted-foreground">This file is in use, so it cannot be deleted from here. Remove it from what uses it first.</p>
                ))}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
