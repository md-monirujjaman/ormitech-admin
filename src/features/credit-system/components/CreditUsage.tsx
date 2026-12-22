import { Skeleton } from '@/components/ui/skeleton';
import { LoadFailed } from '@/features/ai-catalog/components/LoadFailed';
import { formatCredits, formatUsd } from '../format';
import { useCreditLiability } from '../hooks';
import type { WalletFigures } from '../types';
import { Stat } from './shared';

/** How much of the budget is used, for the bar only: the figures themselves stay the server's text. */
export function usedPercent(figures: WalletFigures): number {
  const budget = Number(figures.budgetCredits);
  if (!(budget > 0)) return 0;
  return Math.min(100, Math.max(0, Math.round((Number(figures.usedCredits) / budget) * 100)));
}

function Bar({ percent }: { percent: number }) {
  return (
    <div role="progressbar" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 w-full min-w-24 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}

const rateNote = (figures: WalletFigures) =>
  figures.creditsPerUsd
    ? `USD is provider cost at ${formatCredits(figures.creditsPerUsd)} credits = $1, from the credit settings and this plan's markup as they are now.`
    : 'USD is not available: the credit value or this plan’s markup is not decided.';

/** One row of the accounts list: used of budget, in USD, with the bar. */
export function BudgetCell({ figures }: { figures?: WalletFigures | undefined }) {
  if (!figures) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="space-y-1" title={rateNote(figures)}>
      <p className="whitespace-nowrap text-xs tabular-nums">
        {formatUsd(figures.usedUsd)} of {formatUsd(figures.budgetUsd)} ({usedPercent(figures)}%)
      </p>
      <Bar percent={usedPercent(figures)} />
    </div>
  );
}

export function BudgetSummary({ figures }: { figures: WalletFigures }) {
  const stat = (label: string, usd: string | null, credits: string) => <Stat label={label} value={formatUsd(usd)} hint={`${formatCredits(credits)} credits`} />;
  return (
    <section aria-label="Budget and use" className="space-y-2">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stat('Total budget', figures.budgetUsd, figures.budgetCredits)}
        {stat('Spent', figures.usedUsd, figures.usedCredits)}
        {stat('Left', figures.remainingUsd, figures.remainingCredits)}
      </div>
      <Bar percent={usedPercent(figures)} />
      <p className="text-xs text-muted-foreground">
        {usedPercent(figures)}% used. Budget is spent plus left; left includes credit held for requests in progress. {rateNote(figures)}
      </p>
    </section>
  );
}

export function LiabilityTile() {
  const query = useCreditLiability();
  if (query.isLoading) return <Skeleton className="h-24 w-full" />;
  if (query.isError || !query.data?.outstandingCredits) return <LoadFailed error={query.error} what="the liability" onRetry={() => void query.refetch()} />;
  const { outstandingUsd, outstandingCredits, creditsWithoutRate } = query.data;
  const note = Number(creditsWithoutRate) > 0 ? ` ${formatCredits(creditsWithoutRate)} credits have no USD rate and are not in the dollar figure.` : '';
  return <Stat label="Total liability (all unspent credit)" value={formatUsd(outstandingUsd)} hint={`${formatCredits(outstandingCredits)} credits.${note} The OpenRouter balance is not read here; compare it in OpenRouter.`} />;
}
