import type { LogFilters, LogStatus, UsageFilters, UsageKind } from './types';

export const RANGES = [
  { value: '24h', label: 'Last 24 hours', hours: 24 },
  { value: '7d', label: 'Last 7 days', hours: 24 * 7 },
  { value: '30d', label: 'Last 30 days', hours: 24 * 30 },
  { value: '90d', label: 'Last 90 days', hours: 24 * 90 },
] as const;

export type RangeValue = (typeof RANGES)[number]['value'];

export const KINDS: Array<{ value: UsageKind; label: string }> = [
  { value: 'reply', label: 'Customer replies' },
  { value: 'suggestion', label: 'Reply suggestions' },
  { value: 'follow_up', label: 'Follow-ups' },
  { value: 'image_description', label: 'Image descriptions' },
  { value: 'link_read', label: 'Link reading' },
  { value: 'tagging', label: 'Tagging' },
  { value: 'catalogue_import', label: 'Catalogue import' },
  { value: 'intent_routing', label: 'Intent routing' },
  { value: 'support_reply', label: 'Support replies' },
  { value: 'support_picture', label: 'Support pictures' },
  { value: 'teaching', label: 'Teaching' },
  { value: 'regression_test', label: 'Regression tests' },
  { value: 'dashboard_agent', label: 'Dashboard agent' },
];

export const STATUSES: Array<{ value: LogStatus; label: string }> = [
  { value: 'ok', label: 'Answered, cost known' },
  { value: 'cost_pending', label: 'Answered, cost pending' },
  { value: 'failed', label: 'Provider call failed' },
];

export const kindLabel = (kind: string | null): string => KINDS.find((item) => item.value === kind)?.label ?? kind ?? 'Unknown';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NAME = /^[\w.:/@+-]{1,100}$/;

/** The range as the instants the API wants, ending at the minute so a re-render does not change the query. */
export function rangeFor(value: RangeValue, now = Date.now()): { from: string; to: string } {
  const hours = RANGES.find((range) => range.value === value)?.hours ?? 24 * 7;
  const end = Math.floor(now / 60_000) * 60_000;
  return { from: new Date(end - hours * 3_600_000).toISOString(), to: new Date(end).toISOString() };
}

export interface FilterState {
  range: RangeValue;
  organizationId?: string;
  model?: string;
  kind?: UsageKind;
  status?: LogStatus;
}

/** What is in the address bar, kept only where it is a value the API would accept. */
export function stateFromParams(params: URLSearchParams): FilterState {
  const range = params.get('range');
  const org = params.get('org') ?? undefined;
  const model = params.get('model') ?? undefined;
  const kind = params.get('kind');
  const status = params.get('status');
  return {
    range: RANGES.some((item) => item.value === range) ? (range as RangeValue) : '7d',
    ...(org && UUID.test(org) ? { organizationId: org } : {}),
    ...(model && NAME.test(model) ? { model } : {}),
    ...(KINDS.some((item) => item.value === kind) ? { kind: kind as UsageKind } : {}),
    ...(STATUSES.some((item) => item.value === status) ? { status: status as LogStatus } : {}),
  };
}

export function paramsFromState(state: FilterState): Record<string, string> {
  return {
    ...(state.range !== '7d' ? { range: state.range } : {}),
    ...(state.organizationId ? { org: state.organizationId } : {}),
    ...(state.model ? { model: state.model } : {}),
    ...(state.kind ? { kind: state.kind } : {}),
    ...(state.status ? { status: state.status } : {}),
  };
}

export const usageFilters = (state: FilterState, now?: number): UsageFilters => ({
  ...rangeFor(state.range, now),
  ...(state.organizationId ? { organizationId: state.organizationId } : {}),
  ...(state.model ? { model: state.model } : {}),
  ...(state.kind ? { kind: state.kind } : {}),
});

export const logFilters = (state: FilterState, now?: number): LogFilters => ({ ...usageFilters(state, now), ...(state.status ? { status: state.status } : {}) });

/** 1234567 -> "1.2M". */
export function compact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}K`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

/** A decimal string trimmed to something readable: "4.00000000000000" -> "4", "0.123456789" -> "0.1235". */
export function amount(value: string | null): string {
  if (value === null) return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  if (number === 0) return '0';
  if (Math.abs(number) >= 100) return number.toFixed(0);
  if (Math.abs(number) >= 1) return String(Math.round(number * 100) / 100);
  return String(Number(number.toPrecision(3)));
}
