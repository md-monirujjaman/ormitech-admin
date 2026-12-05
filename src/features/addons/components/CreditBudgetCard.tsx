import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatCredits, formatUsd } from '@/features/credit-system/format';
import { useCreditAccount, useTopUpAccount } from '@/features/credit-system/hooks';

/**
 * How much of this user's AI credit budget is used, live: what the plan gave (allocated), what the workspaces spent, and what is left. The
 * credit belongs to the user, so every workspace they own spends from the same balance. Figures come from the credit system and are shown as the
 * API gives them; when they cannot be read, that is said, never shown as zero.
 */
/** The most the API adds in one top-up. It checks this too; the form says so before asking. */
export const MAX_TOP_UP_USD = 50;
const USD_PATTERN = /^[0-9]+([.][0-9]{1,2})?$/;

export function CreditBudgetCard({ userId }: { userId: string }) {
  const query = useCreditAccount(userId);
  const { can } = usePermissions();
  const topUp = useTopUpAccount();
  const [usd, setUsd] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | undefined>();
  const [confirming, setConfirming] = useState(false);
  // One key per attempt: a retry of the same top-up adds once, a new top-up gets a new key.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [done, setDone] = useState<string | null>(null);
  const wallet = query.data?.wallet;
  const allocated = wallet ? Number(wallet.allocatedCredits) : 0;
  const used = wallet ? Number(wallet.usedCredits) : 0;
  const percent = allocated > 0 ? Math.min(100, Math.round((used / allocated) * 100)) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Credit budget</CardTitle>
        <CardDescription>The AI credit this user has, and how much of it is used. All of their workspaces spend from the same balance.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3" aria-live="polite">
        {query.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading the credit figures…</p>
        ) : !wallet ? (
          <p className="text-sm text-muted-foreground">The credit figures are not available. Only super admins can see them.</p>
        ) : (
          <>
            <div className="grid gap-4 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Budget given</p>
                <p className="font-medium tabular-nums">{formatCredits(wallet.allocatedCredits)} credits</p>
                <p className="text-xs text-muted-foreground">{formatUsd(wallet.allocatedUsd)} of plan budget</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Used</p>
                <p className="font-medium tabular-nums">{formatCredits(wallet.usedCredits)} credits</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Left</p>
                <p className="font-medium tabular-nums">{formatCredits(wallet.availableCredits)} credits</p>
                <p className="text-xs text-muted-foreground">{formatCredits(wallet.heldCredits)} held for requests in progress</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Used so far</p>
                <p className="font-medium tabular-nums">{allocated > 0 ? `${percent}%` : '—'}</p>
              </div>
            </div>
            <Progress value={percent} aria-label="Share of the budget used" indicatorClassName={percent >= 90 ? 'bg-destructive' : undefined} />
            {allocated > 0 && Number(wallet.availableCredits) <= 0 && <p className="text-sm text-destructive">The budget is used up.</p>}

            {can('ai_credits.write') && (
              <form
                className="grid items-end gap-3 border-t border-border pt-4 md:grid-cols-[10rem_minmax(0,1fr)_auto]"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  const amount = usd.trim();
                  if (!USD_PATTERN.test(amount) || Number(amount) <= 0) return setProblem('Type an amount in USD, like 5 or 2.50.');
                  if (Number(amount) > MAX_TOP_UP_USD) return setProblem(`Add at most $${MAX_TOP_UP_USD} at a time.`);
                  if (reason.trim().length < 3) return setProblem('Say why, in a few words.');
                  setProblem(undefined);
                  topUp.reset();
                  setConfirming(true);
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="top-up-usd">Extra budget (USD)</Label>
                  <Input
                    id="top-up-usd"
                    inputMode="decimal"
                    value={usd}
                    onChange={(event) => {
                      setUsd(event.target.value);
                      setKey(crypto.randomUUID());
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="top-up-reason">Why (kept in the audit log)</Label>
                  <Input id="top-up-reason" autoComplete="off" maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
                </div>
                <Button type="submit" variant="outline">
                  Add extra budget
                </Button>
                <p className="text-xs text-muted-foreground md:col-span-3">
                  Use this when the plan budget is used up and the user needs a little more without changing plan. Up to ${MAX_TOP_UP_USD} at a time.
                </p>
                {problem && (
                  <p role="alert" className="text-xs text-destructive md:col-span-3">
                    {problem}
                  </p>
                )}
              </form>
            )}
            {done && (
              <p role="status" className="text-sm">
                {done}
              </p>
            )}
          </>
        )}
      </CardContent>
      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || topUp.isPending ? undefined : setConfirming(false))}
          title={`Add $${usd.trim()} of credit?`}
          description={`This adds credit worth $${usd.trim()} (with the plan's markup) to this user's wallet, for all of their workspaces. It cannot be taken back.`}
          confirmLabel="Add extra budget"
          isPending={topUp.isPending}
          onConfirm={() =>
            topUp.mutate(
              { userId, usd: usd.trim(), reason: reason.trim(), idempotencyKey: key },
              {
                onSuccess: (result) => {
                  setConfirming(false);
                  setDone(`Added ${formatCredits(result.credits)} credits.`);
                  setUsd('');
                  setReason('');
                  setKey(crypto.randomUUID());
                },
              },
            )
          }
        >
          {topUp.error ? (
            <p role="alert" className="text-xs text-destructive">
              {apiErrorMessage(topUp.error, 'The extra budget could not be added.')}
            </p>
          ) : null}
        </ConfirmDialog>
      )}
    </Card>
  );
}
