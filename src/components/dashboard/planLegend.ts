/** "Starter 23 (82%)": the figures are readable without hovering. */
export function planLegend(data: { plan: string; count: number }[], plan: string): string {
  const total = data.reduce((sum, entry) => sum + entry.count, 0);
  const count = data.find((entry) => entry.plan === plan)?.count ?? 0;
  return `${plan} ${count.toLocaleString('en-US')} (${total ? Math.round((count / total) * 100) : 0}%)`;
}
