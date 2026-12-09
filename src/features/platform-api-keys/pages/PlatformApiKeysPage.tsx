import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { useApiKeys, useCreateApiKey, useRevokeApiKey } from '../hooks';
import type { CreatedKey } from '../types';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';
const when = (value: string | null, empty: string) => (value ? new Date(value).toLocaleString() : empty);

/**
 * Platform API keys: for outside systems that call the platform-level API (not a customer workspace). The full key is shown once, right after it is
 * made, and can never be read again; only its start, scopes, expiry and last use are listed. A revoked key stops working at once.
 */
export default function PlatformApiKeysPage() {
  const { can } = usePermissions();
  const canWrite = can('api.write');
  const query = useApiKeys();
  const create = useCreateApiKey();
  const revoke = useRevokeApiKey();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>([]);
  const [expiry, setExpiry] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedKey | null>(null);
  const [copied, setCopied] = useState(false);
  const data = query.data;

  async function add() {
    setError(null);
    try {
      const result = await create.mutateAsync({ name: name.trim(), scopes, ...(expiry ? { expiresAt: new Date(`${expiry}T23:59:59`).toISOString() } : {}) });
      setCreated(result);
      setCopied(false);
      setName('');
      setScopes([]);
      setExpiry('');
    } catch (failure) {
      setError(apiErrorMessage(failure, 'The key could not be created.'));
    }
  }

  async function stop(id: string) {
    setError(null);
    try {
      await revoke.mutateAsync(id);
    } catch (failure) {
      setError(apiErrorMessage(failure, 'The key could not be revoked.'));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="Platform API Keys" description="Keys for outside systems to call the platform API. Only a hash is stored; a key is shown once, when it is made." />
      {created && (
        <Card role="alert" className="space-y-2 border-primary p-4">
          <p className="text-sm font-medium">Copy this key now. It will not be shown again.</p>
          <code className="block break-all rounded bg-muted p-2 text-xs">{created.key}</code>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(created.key).then(() => setCopied(true));
              }}
            >
              {copied ? 'Copied' : 'Copy key'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCreated(null)}>
              I have saved it
            </Button>
          </div>
        </Card>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {query.isError && !data ? (
        <ErrorState title="Couldn't load API keys" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          {canWrite && (
            <Card className="space-y-3 p-4">
              <h2 className="text-sm font-medium">Create a key</h2>
              <div className="flex flex-wrap items-end gap-3">
                <input aria-label="Key name" placeholder="Name, e.g. Reporting" className={`${INPUT} w-56`} value={name} onChange={(event) => setName(event.target.value)} />
                <input aria-label="Expiry date" type="date" className={INPUT} value={expiry} onChange={(event) => setExpiry(event.target.value)} />
              </div>
              <fieldset className="space-y-1">
                <legend className="text-xs text-muted-foreground">Scopes (what the key may do). Leave the date empty for a key that does not expire.</legend>
                {data.scopes.map((item) => (
                  <label key={item.scope} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={scopes.includes(item.scope)} onChange={(event) => setScopes((current) => (event.target.checked ? [...current, item.scope] : current.filter((scope) => scope !== item.scope)))} />
                    <code className="text-xs">{item.scope}</code> <span className="text-muted-foreground">{item.label}</span>
                  </label>
                ))}
              </fieldset>
              <Button size="sm" disabled={!name.trim() || scopes.length === 0 || create.isPending} onClick={() => void add()}>
                Create key
              </Button>
            </Card>
          )}

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-medium">Keys</h2>
            {data.keys.length === 0 ? (
              <p className="text-sm text-muted-foreground">No keys yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Key starts</TableHead>
                    <TableHead>Scopes</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Last used</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.keys.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        {row.name}
                        {row.createdBy && <span className="block text-xs text-muted-foreground">by {row.createdBy}</span>}
                      </TableCell>
                      <TableCell>
                        <code className="text-xs">{row.prefix}…</code>
                      </TableCell>
                      <TableCell className="text-xs">{row.scopes.join(', ')}</TableCell>
                      <TableCell className="text-xs">{when(row.expiresAt, 'Never')}</TableCell>
                      <TableCell className="text-xs">{when(row.lastUsedAt, 'Never')}</TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'active' ? 'success' : 'destructive'}>{row.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {canWrite && row.status !== 'revoked' && (
                          <Button size="sm" variant="outline" aria-label={`Revoke ${row.name}`} disabled={revoke.isPending} onClick={() => void stop(row.id)}>
                            Revoke
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
