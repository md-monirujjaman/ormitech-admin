import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { apiErrorMessage } from '@/lib/apiError';
import { useSetRequired, useTwoFactorPolicy } from '../hooks';

/**
 * "Require two-factor authentication for Super Admins". Off unless someone switches it on, and never switched on by a deploy. The API refuses to
 * switch it on while any Super Admin has not enrolled and kept a recovery code: this card shows who is not ready so it can be fixed first.
 */
export function PolicyCard() {
  const policy = useTwoFactorPolicy(true);
  const setRequired = useSetRequired();
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const data = policy.data;

  async function apply(required: boolean) {
    setNotice(null);
    try {
      await setRequired.mutateAsync({ required, confirm: required });
      setNotice({ ok: true, text: required ? 'Two-factor authentication is now required for Super Admins.' : 'The requirement is switched off.' });
    } catch (failure) {
      setNotice({ ok: false, text: apiErrorMessage(failure, 'The change was refused.') });
    } finally {
      setConfirming(false);
    }
  }

  if (policy.isError) {
    return <ErrorState title="Couldn't load the requirement" description={apiErrorMessage(policy.error, 'The OrmiTech API refused the request.')} onRetry={() => policy.refetch()} />;
  }
  if (!data) return <Skeleton className="h-56 w-full" />;

  const blocked = data.superAdmins.filter((admin) => !admin.ready);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              Require two-factor for Super Admins
              <Badge variant={data.required ? 'default' : 'secondary'}>{data.required ? 'Required' : 'Off'}</Badge>
            </CardTitle>
            <CardDescription>
              When on, a Super Admin without two-factor must set it up before they can sign in, and an existing session ends at its next refresh.
            </CardDescription>
          </div>
          <Switch
            aria-label="Require two-factor authentication for Super Admins"
            checked={data.required}
            disabled={setRequired.isPending || (!data.required && !data.canRequire)}
            onCheckedChange={(next) => (next ? setConfirming(true) : void apply(false))}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="divide-y rounded-xl border" aria-label="Super Admin readiness">
          {data.superAdmins.map((admin) => (
            <li key={admin.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="font-medium">{admin.name}</span> <span className="text-muted-foreground">{admin.email}</span>
              </span>
              {admin.ready ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-success">
                  <CheckCircle2 className="size-4" aria-hidden /> Ready · {admin.recoveryCodesRemaining} recovery codes
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs text-warning">
                  <AlertTriangle className="size-4" aria-hidden />
                  {admin.enrolled ? 'No recovery codes left' : 'Not enrolled'}
                </span>
              )}
            </li>
          ))}
        </ul>
        {!data.required && blocked.length > 0 && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            It cannot be switched on until every Super Admin above is ready. Each one sets up two-factor from their own Two-factor page.
          </p>
        )}
        {notice && (
          <p role={notice.ok ? 'status' : 'alert'} className={notice.ok ? 'text-sm text-success' : 'text-sm text-destructive'}>
            {notice.text}
          </p>
        )}
      </CardContent>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Require two-factor for Super Admins?"
        description="A Super Admin who loses both their authenticator and their recovery codes will be locked out of the panel. Recovery then needs direct database access (see the recovery procedure in the API docs)."
        confirmLabel="Yes, require it"
        destructive
        isPending={setRequired.isPending}
        onConfirm={() => void apply(true)}
      />
    </Card>
  );
}
