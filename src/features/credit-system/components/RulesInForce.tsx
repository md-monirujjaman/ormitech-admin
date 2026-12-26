import { MODE_LABEL } from '@/features/ai-credits/format';
import { useCreditSettings, usePlanBudgets } from '../hooks';
import type { PlanBudget } from '../types';

/** "20% on every plan", or each plan's own when they differ. A plan with none is named: its requests are not charged until it is set. */
export function markupInWords(plans: PlanBudget[]): string {
  const active = plans.filter((plan) => plan.status === 'active');
  const decided = active.filter((plan) => plan.markupPercent !== null);
  const missing = active.filter((plan) => plan.markupPercent === null).map((plan) => plan.name);
  if (decided.length === 0) return 'not set on any plan';
  const values = [...new Set(decided.map((plan) => Number(plan.markupPercent)))];
  const said = values.length === 1 ? `${values[0]}% on ${missing.length === 0 ? 'every plan' : 'the plans that have one'}` : decided.map((plan) => `${plan.name} ${Number(plan.markupPercent)}%`).join(', ');
  return missing.length === 0 ? said : `${said}; not set: ${missing.join(', ')}`;
}

/** The saved mode and the markup customers are really charged, read from the same place the API charges from. */
export function RulesInForce() {
  const settings = useCreditSettings().data;
  const plans = usePlanBudgets().data;
  return (
    <p className="text-sm text-muted-foreground">
      Credit mode: <span className="font-medium text-foreground">{settings ? MODE_LABEL[settings.mode.platform] : 'Not available'}</span>
      {' · '}
      Markup charged: <span className="font-medium text-foreground">{plans ? markupInWords(plans.items) : 'Not available'}</span>
    </p>
  );
}
