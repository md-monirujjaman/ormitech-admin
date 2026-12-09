import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { useAiGateway, useCheckGateway } from '@/features/ai-catalog/hooks';
import { useStorageOverview } from '@/features/storage/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { useEmailProvider, useVerifyEmail } from '../hooks';

const VERIFY_TEXT: Record<string, string> = {
  not_configured: 'Email is not configured on the server.',
  auth: 'The mail server refused the login (check the user name and password in the server settings).',
  connection: 'Could not reach the mail server (check the host and port).',
  timeout: 'The mail server did not answer in time.',
  rejected: 'The mail server rejected the connection.',
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border py-2 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

/**
 * Where the platform's outside services stand: outgoing email, the AI gateway and file storage. Read-only. These are set in the server's environment, so
 * nothing here edits them and no secret is ever shown: a password or key is only "set" or "not set" (the AI gateway shows the last four characters it
 * already showed). "Check connection" logs in and sends nothing; sending a test email is a separate action on the Email page.
 */
export default function SmtpProvidersPage() {
  const { can } = usePermissions();
  const canCheck = can('email.write') || can('settings.write') || can('ai_providers.write');
  const email = useEmailProvider();
  const verify = useVerifyEmail();
  const gateway = useAiGateway();
  const checkGateway = useCheckGateway();
  const storage = useStorageOverview();
  const data = email.data;

  return (
    <div className="space-y-6">
      <PageHeader showMockNotice={false} title="SMTP & Providers" description="Outgoing email, the AI gateway and file storage. Read-only; the settings live in the server environment, and no secret is shown." />
      {email.isError && !data ? (
        <ErrorState title="Couldn't load the email provider" description={apiErrorMessage(email.error, 'The OrmiTech API refused the request.')} onRetry={() => email.refetch()} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Outgoing email (SMTP)</h2>
            <Badge variant={data.configured ? 'success' : 'destructive'}>{data.configured ? 'Configured' : 'Not configured'}</Badge>
          </div>
          <div>
            <Row label="Mail server">{data.host ?? '—'}</Row>
            <Row label="Port and security">
              {data.port} · {data.security}
            </Row>
            <Row label="Login user">{data.username ?? '—'}</Row>
            <Row label="Password">{data.passwordSet ? 'Set' : 'Not set'}</Row>
            <Row label="Sends from">{data.senderName ? `${data.senderName} <${data.sender ?? ''}>` : (data.sender ?? '—')}</Row>
            <Row label="Replies go to">{data.replyTo ?? '—'}</Row>
            <Row label="Last 24 hours">
              {data.deliveries.last24h.sent} sent · {data.deliveries.last24h.failed} failed · {data.deliveries.last24h.queued} waiting
            </Row>
            <Row label="Last 7 days">
              {data.deliveries.last7d.sent} sent · {data.deliveries.last7d.failed} failed · {data.deliveries.last7d.queued} waiting
            </Row>
            <Row label="Latest failure">{data.deliveries.lastFailure ? `${data.deliveries.lastFailure.code ?? 'unknown'} at ${new Date(data.deliveries.lastFailure.at).toLocaleString()}` : 'None'}</Row>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {canCheck && (
              <Button size="sm" variant="outline" disabled={verify.isPending} onClick={() => verify.mutate()}>
                {verify.isPending ? 'Checking…' : 'Check connection'}
              </Button>
            )}
            <span className="text-xs text-muted-foreground">Logs in to the mail server only. No email is sent.</span>
            <Link to={ROUTES.email} className="text-xs underline">
              Email templates, delivery log and test email
            </Link>
          </div>
          {verify.data && (
            <p role="status" className="text-sm">
              {verify.data.ok ? 'Connection works: the mail server accepted the login.' : (VERIFY_TEXT[verify.data.code ?? ''] ?? 'The connection check failed.')}
            </p>
          )}
          {verify.isError && <p role="alert" className="text-sm text-destructive">{apiErrorMessage(verify.error, 'The check could not run.')}</p>}
        </Card>
      )}

      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">AI gateway</h2>
          {gateway.data && <Badge variant={gateway.data.configured ? 'success' : 'destructive'}>{gateway.data.configured ? 'Key set' : 'No key'}</Badge>}
        </div>
        {gateway.data ? (
          <div>
            <Row label="Address">{gateway.data.baseUrl}</Row>
            <Row label="Key">{gateway.data.keyMask ?? 'Not set'}</Row>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{gateway.isError ? 'Could not load the AI gateway.' : 'Loading…'}</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {canCheck && (
            <Button size="sm" variant="outline" disabled={checkGateway.isPending} onClick={() => checkGateway.mutate()}>
              {checkGateway.isPending ? 'Checking…' : 'Check connection'}
            </Button>
          )}
          <Link to={ROUTES.aiProviders} className="text-xs underline">
            Models, routing and instructions
          </Link>
        </div>
        {checkGateway.data && <p role="status" className="text-sm">AI gateway: {checkGateway.data.check.status.replace(/_/g, ' ')}.</p>}
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">File storage</h2>
          {storage.data && <Badge variant={storage.data.r2Configured ? 'success' : 'outline'}>{storage.data.r2Configured ? 'Cloud storage (R2)' : 'Local disk'}</Badge>}
        </div>
        <p className="text-xs text-muted-foreground">Usage and limits are on the Storage page; uploaded files are in the Media Library. Bucket, keys and addresses are never shown.</p>
        <div className="flex gap-3 text-xs">
          <Link to={ROUTES.storage} className="underline">
            Storage
          </Link>
          <Link to={ROUTES.media} className="underline">
            Media Library
          </Link>
        </div>
      </Card>
    </div>
  );
}
