import type { Plan } from '@/types/plan';

/** The plans OrmiTech sells, cheapest first. */
const SOLD_PLANS = [
  ['free', 'Free'],
  ['starter', 'Starter'],
  ['growth', 'Growth'],
  ['accelerate', 'Accelerate'],
  ['enterprise', 'Enterprise'],
] as const;

/**
 * The choices of the plan filter. The value is the plan's key (slug), because that is what an organization stores.
 * Every sold plan is listed even when it has no row in the plan catalogue, and any other plan of the catalogue follows.
 */
export function planOptions(plans: Pick<Plan, 'slug' | 'name'>[]): { value: string; label: string }[] {
  const sold = SOLD_PLANS.map(([value, name]) => ({ value: value as string, label: plans.find((plan) => plan.slug === value)?.name ?? name }));
  const others = plans.filter((plan) => !sold.some((option) => option.value === plan.slug));
  return [...sold, ...others.map((plan) => ({ value: plan.slug, label: plan.name }))];
}
