import type { Percentile } from './types';

/** "at most 250 ms", "at most 2.5 s", "over 5 s" (the slowest bucket), or a dash when nothing was measured. */
export function formatPercentile(value: Percentile | null): string {
  if (!value) return '—';
  if (value.overflow || value.atMostMs === null) return 'over 5 s';
  return `≤ ${formatMs(value.atMostMs)}`;
}

export const formatMs = (ms: number): string => (ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`);

/** 0.0123 -> "1.2%", 0 -> "0%", 0.0004 -> "<0.1%". */
export function formatRate(rate: number): string {
  if (rate === 0) return '0%';
  if (rate < 0.001) return '<0.1%';
  return `${(rate * 100).toFixed(rate < 0.1 ? 1 : 0)}%`;
}

export const RANGE_LABEL: Record<string, string> = { '1h': 'Last hour', '6h': 'Last 6 hours', '24h': 'Last 24 hours', '7d': 'Last 7 days' };

/** "GET /api/v1/orders/:id" split for display. */
export function splitRoute(route: string): { method: string; path: string } {
  const space = route.indexOf(' ');
  return space < 0 ? { method: '', path: route } : { method: route.slice(0, space), path: route.slice(space + 1) };
}

export type RouteSort = 'busiest' | 'slowest' | 'errors';

export const SORTS: Array<{ value: RouteSort; label: string }> = [
  { value: 'busiest', label: 'Busiest first' },
  { value: 'slowest', label: 'Slowest (p95) first' },
  { value: 'errors', label: 'Most server errors first' },
];

/** Sorts a copy. A route with no p95 sorts last when ordering by slowness; overflow counts as slower than any bucket. */
export function sortRoutes<T extends { total: number; classes: { s5xx: number }; serverErrorRate: number; p95: Percentile | null }>(rows: readonly T[], by: RouteSort): T[] {
  const slow = (row: T) => (row.p95 === null ? -1 : row.p95.overflow ? Number.POSITIVE_INFINITY : (row.p95.atMostMs ?? -1));
  const copy = [...rows];
  if (by === 'busiest') return copy.sort((a, b) => b.total - a.total);
  if (by === 'slowest') return copy.sort((a, b) => slow(b) - slow(a) || b.total - a.total);
  return copy.sort((a, b) => b.classes.s5xx - a.classes.s5xx || b.serverErrorRate - a.serverErrorRate || b.total - a.total);
}
