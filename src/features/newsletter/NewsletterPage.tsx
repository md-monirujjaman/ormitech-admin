import { Download, Mail, Search, Send, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { cn } from '@/lib/utils';
import { newsletterApi, type Subscriber } from './newsletterApi';

const PAGE = 50;
const EMAIL = /[^\s@,;<>"']+@[^\s@,;<>"']+\.[^\s@,;<>"']{2,}/g;
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
function download(rows: Subscriber[]) {
  const lines = ['email,status,source,subscribed_at,unsubscribed_at', ...rows.map((r) => [r.email, r.status, r.source, r.consentedAt, r.unsubscribedAt ?? ''].map(csvCell).join(','))];
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Where the footer's email box ends up: the list, a CSV export and import, and one message to everyone subscribed. */
export default function NewsletterPage() {
  const { can } = usePermissions();
  const canWrite = can('blog.write');
  const queryClient = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);

  const list = useQuery({
    queryKey: ['newsletter', 'list', status, search, page],
    queryFn: () => newsletterApi.list({ ...(status === 'all' ? {} : { status }), ...(search.trim() ? { q: search.trim() } : {}), limit: PAGE, offset: page * PAGE }),
    placeholderData: keepPreviousData,
  });
  const campaigns = useQuery({ queryKey: ['newsletter', 'campaigns'], queryFn: newsletterApi.campaigns, refetchInterval: (query) => (query.state.data?.some((c) => c.status === 'sending') ? 4000 : false) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['newsletter'] });
  const fail = (error: unknown) => setNote({ ok: false, text: apiErrorMessage(error, 'The change was refused.') });

  const exporting = useMutation({ mutationFn: newsletterApi.exportAll, onSuccess: (rows) => download(rows), onError: fail });
  const importing = useMutation({
    mutationFn: (emails: string[]) => newsletterApi.import(emails),
    onSuccess: (r) => { setNote({ ok: true, text: `${r.added} added, ${r.alreadyThere} already on the list, ${r.invalid} not valid.` }); return refresh(); },
    onError: fail,
  });
  const toggle = useMutation({ mutationFn: (s: Subscriber) => newsletterApi.setStatus(s.id, s.status === 'subscribed' ? 'unsubscribed' : 'subscribed'), onSuccess: refresh, onError: fail });
  const sending = useMutation({
    mutationFn: () => newsletterApi.send({ subject: subject.trim(), message: body }),
    onSuccess: (c) => { setConfirmSend(false); setSubject(''); setBody(''); setNote({ ok: true, text: `Sending to ${c.total} people. You can follow it below.` }); return refresh(); },
    onError: (error) => { setConfirmSend(false); fail(error); },
  });

  const onFile = async (chosen: File | undefined) => {
    if (!chosen) return;
    const emails = (await chosen.text()).match(EMAIL) ?? [];
    if (emails.length === 0) setNote({ ok: false, text: 'No email address found in that file.' });
    else importing.mutate(emails.slice(0, 20000));
  };

  const data = list.data;
  const subscribed = data?.counts.subscribed ?? 0;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Newsletter"
        description="Everyone who left an address in the website footer. Export or import the list as CSV, and send one message to everyone still subscribed."
        showMockNotice={false}
        actions={
          <>
            <Button variant="outline" onClick={() => exporting.mutate()} disabled={exporting.isPending}>
              <Download className="size-4" aria-hidden />
              {exporting.isPending ? 'Preparing…' : 'Export CSV'}
            </Button>
            {canWrite && (
              <>
                <input ref={file} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(event) => { const chosen = event.target.files?.[0]; event.target.value = ''; void onFile(chosen); }} />
                <Button variant="outline" onClick={() => file.current?.click()} disabled={importing.isPending}>
                  <Upload className="size-4" aria-hidden />
                  {importing.isPending ? 'Importing…' : 'Import CSV'}
                </Button>
              </>
            )}
          </>
        }
      />
      {note && <p role={note.ok ? 'status' : 'alert'} className={cn('rounded-lg border px-3 py-2 text-sm', note.ok ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700' : 'border-destructive/30 bg-destructive/5 text-destructive')}>{note.text}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        {[['Subscribed', data?.counts.subscribed], ['Unsubscribed', data?.counts.unsubscribed], ['Total', data ? data.counts.subscribed + data.counts.unsubscribed : undefined]].map(([label, value]) => (
          <Card key={label as string} className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value ?? '—'}</p></Card>
        ))}
      </div>

      {canWrite && (
        <Card className="space-y-3 p-4">
          <h2 className="text-sm font-semibold">Send a message</h2>
          <p className="text-xs text-muted-foreground">Goes to {subscribed} subscribed address(es). Plain text; line breaks are kept. An unsubscribe link is added to every message.</p>
          <div className="space-y-1.5"><Label htmlFor="nl-subject">Subject</Label><Input id="nl-subject" value={subject} maxLength={150} onChange={(event) => setSubject(event.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="nl-body">Message</Label><Textarea id="nl-body" rows={8} value={body} maxLength={20000} onChange={(event) => setBody(event.target.value)} /></div>
          <Button onClick={() => setConfirmSend(true)} disabled={!subject.trim() || !body.trim() || subscribed === 0 || sending.isPending}>
            <Send className="size-4" aria-hidden />
            Send to everyone
          </Button>
        </Card>
      )}

      {(campaigns.data?.length ?? 0) > 0 && (
        <Card className="p-4">
          <h2 className="mb-2 text-sm font-semibold">Sends</h2>
          <ul className="divide-y divide-border text-sm">
            {campaigns.data?.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 flex-1 truncate font-medium">{c.subject}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{c.sent}/{c.total} sent{c.failed ? `, ${c.failed} failed` : ''} · {dateFormat.format(new Date(c.createdAt))}</span>
                <Badge variant={c.status === 'done' ? 'success' : c.status === 'failed' ? 'destructive' : 'default'}>{c.status === 'sending' ? 'Sending…' : c.status === 'done' ? 'Done' : 'Stopped'}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-lg border border-border bg-muted/30 p-1" role="group" aria-label="Filter by status">
          {(['all', 'subscribed', 'unsubscribed'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(0); }} className={cn('rounded-md px-3 py-1.5 text-sm capitalize transition-colors', status === value ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground')}>{value}</button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-9" placeholder="Search an address" aria-label="Search addresses" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
        </div>
      </div>

      {list.isError ? (
        <ErrorState title="Couldn't load the list" description={apiErrorMessage(list.error, 'The OrmiTech API refused the request.')} onRetry={() => list.refetch()} />
      ) : list.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (data?.items.length ?? 0) === 0 ? (
        <EmptyState icon={Mail} title="No addresses" description="Nobody matches this filter yet." />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {data?.items.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{s.email}</span>
                <span className="text-xs text-muted-foreground">{s.source} · {dateFormat.format(new Date(s.consentedAt))}</span>
                <Badge variant={s.status === 'subscribed' ? 'success' : 'secondary'}>{s.status}</Badge>
                {canWrite && <Button size="sm" variant="ghost" disabled={toggle.isPending} onClick={() => toggle.mutate(s)}>{s.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}</Button>}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground">
            <span>{data?.total} address(es) · page {page + 1} of {pages}</span>
            <span className="flex gap-1">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </span>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={confirmSend}
        onOpenChange={setConfirmSend}
        title={`Send to ${subscribed} people?`}
        description={`"${subject.trim()}" will be emailed to everyone subscribed. It cannot be recalled once it starts.`}
        confirmLabel="Send now"
        isPending={sending.isPending}
        onConfirm={() => sending.mutate()}
      />
    </div>
  );
}
