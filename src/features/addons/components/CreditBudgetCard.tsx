import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatCredits, formatUsd } from '@/features/credit-system/format';
import { useCreditAccount } from '@/features/credit-system/hooks';

/**
 * How much of this user's AI credit budget is used, live: what the plan gave (allocated), what the workspaces spent, and what is left. The
 * credit belongs to the user, so every workspace they own spends from the same balance. Figures come from the credit system and are shown as the
 * API gives them; when they cannot be read, that is said, never shown as zero.
 */
export function CreditBudgetCard({ userId }: { userId: string }) {
  const query = useCreditAccount(userId);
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
          </>
        )}
      </CardContent>
    </Card>
  );
}
