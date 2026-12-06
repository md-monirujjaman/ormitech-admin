import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { useSystemConfiguration } from '../hooks';
import type { ConfigEntry } from '../types';

const show = (value: ConfigEntry['value']) => (typeof value === 'boolean' ? <Badge variant={value ? 'success' : 'outline'}>{value ? 'On' : 'Off'}</Badge> : value === null ? '—' : <span className="font-mono">{String(value)}</span>);

/**
 * What the API is running with: its limits and switches, read from its environment. Read-only on purpose: these are set in the deployment's
 * environment (Coolify) and need a redeploy, and no secret, address or credential is ever sent here. What can be changed without a deploy is in
 * General Settings, Maintenance Mode and Feature Flags.
 */
export default function SystemConfigurationPage() {
  const query = useSystemConfiguration();

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Configuration"
        description="The limits and switches the API is running with. Read-only: change them in the deployment environment and redeploy."
        showMockNotice={false}
      />

      {query.isError ? (
        <ErrorState title="Couldn't load the configuration" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <div className="grid max-w-3xl gap-4">
          {query.data.groups.map((group) => (
            <Card key={group.title} className="p-5">
              <h3 className="mb-3 text-sm font-semibold">{group.title}</h3>
              <dl className="divide-y divide-border">
                {group.entries.map((entry) => (
                  <div key={entry.key} className="flex items-center justify-between gap-4 py-2 text-sm">
                    <dt className="text-muted-foreground">{entry.label}</dt>
                    <dd>{show(entry.value)}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ))}
          <p className="text-xs text-muted-foreground">Values come from the API server that answered this request. With more than one server, check each one if they might differ.</p>
        </div>
      )}
    </div>
  );
}
