import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { creditPacksApi, type PaymentGateway } from '../api';

const INPUT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

/**
 * Which payment methods clients can use at checkout. Switching one on needs its credentials on the server (they are set in the hosting
 * environment, never here). A gateway in sandbox mode never touches real money.
 */
export function GatewaysCard({ canWrite, onError }: { canWrite: boolean; onError: (message: string | null) => void }) {
  const client = useQueryClient();
  const [tests, setTests] = useState<Record<string, { ok: boolean; message: string } | 'running'>>({});
  const gateways = useQuery({ queryKey: ['credit-packs', 'gateways'], queryFn: creditPacksApi.gateways });
  const save = useMutation({
    mutationFn: (input: { gateway: PaymentGateway; change: Partial<PaymentGateway> }) => {
      const next = { ...input.gateway, ...input.change };
      return creditPacksApi.saveGateway(input.gateway.key, { enabled: next.enabled, mode: next.mode, customerPaysFee: next.customerPaysFee, position: next.position });
    },
    onSuccess: (rows) => client.setQueryData(['credit-packs', 'gateways'], rows),
  });

  const change = async (gateway: PaymentGateway, patch: Partial<PaymentGateway>) => {
    onError(null);
    try {
      await save.mutateAsync({ gateway, change: patch });
      setTests((current) => {
        const { [gateway.key]: _dropped, ...rest } = current;
        return rest;
      });
    } catch (failure) {
      onError(apiErrorMessage(failure, 'That change could not be saved.'));
    }
  };

  const test = async (gateway: PaymentGateway) => {
    setTests((current) => ({ ...current, [gateway.key]: 'running' }));
    try {
      const result = await creditPacksApi.testGateway(gateway.key);
      setTests((current) => ({ ...current, [gateway.key]: result }));
    } catch (failure) {
      setTests((current) => ({ ...current, [gateway.key]: { ok: false, message: apiErrorMessage(failure, 'The test could not run.') } }));
    }
  };

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-medium">Payment methods</h2>
        <p className="text-xs text-muted-foreground">Clients choose among the methods that are on. Keys and passwords stay in the server environment; this only switches a method on or off.</p>
      </div>
      {gateways.isError ? (
        <ErrorState title="Couldn't load payment methods" description={apiErrorMessage(gateways.error, 'The OrmiTech API refused the request.')} onRetry={() => gateways.refetch()} />
      ) : !gateways.data ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <ul className="divide-y">
          {gateways.data.map((gateway) => {
            const result = tests[gateway.key];
            const isManual = gateway.key === 'manual';
            return (
              <li key={gateway.key} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-44 flex-1">
                  <div className="text-sm font-medium">
                    {gateway.label}
                    {gateway.enabled ? <Badge variant="success" className="ml-2">On</Badge> : <Badge variant="outline" className="ml-2">Off</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isManual ? 'Customer pays OrmiTech by hand; an administrator confirms.' : gateway.configured ? `Credentials found for ${gateway.mode}.` : `No ${gateway.mode} credentials on the server yet: it cannot be switched on.`}
                  </p>
                  {result && (
                    <p role="status" className={`text-xs ${result === 'running' ? 'text-muted-foreground' : result.ok ? 'text-emerald-600' : 'text-destructive'}`}>
                      {result === 'running' ? 'Testing…' : result.message}
                    </p>
                  )}
                </div>
                {!isManual && (
                  <>
                    <select aria-label={`${gateway.label} mode`} className={INPUT} disabled={!canWrite || save.isPending} value={gateway.mode} onChange={(event) => void change(gateway, { mode: event.target.value as PaymentGateway['mode'] })}>
                      <option value="sandbox">Sandbox (test money)</option>
                      <option value="live">Live (real money)</option>
                    </select>
                    <label className="flex items-center gap-1.5 text-xs">
                      <input type="checkbox" disabled={!canWrite || save.isPending} checked={gateway.customerPaysFee} onChange={(event) => void change(gateway, { customerPaysFee: event.target.checked })} />
                      Customer pays the fee
                    </label>
                  </>
                )}
                <label className="flex items-center gap-1.5 text-xs">
                  Order
                  <input aria-label={`${gateway.label} order`} type="number" min={0} max={1000} className={`${INPUT} w-20`} disabled={!canWrite || save.isPending} defaultValue={gateway.position} onBlur={(event) => { const value = Number(event.target.value); if (Number.isInteger(value) && value !== gateway.position) void change(gateway, { position: value }); }} />
                </label>
                {!isManual && (
                  <Button size="sm" variant="outline" disabled={!canWrite || !gateway.configured || result === 'running'} onClick={() => void test(gateway)}>
                    Test connection
                  </Button>
                )}
                {canWrite && (
                  <Button size="sm" variant={gateway.enabled ? 'outline' : 'default'} disabled={save.isPending || (!gateway.enabled && !gateway.configured)} onClick={() => void change(gateway, { enabled: !gateway.enabled })}>
                    {gateway.enabled ? 'Switch off' : 'Switch on'}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
