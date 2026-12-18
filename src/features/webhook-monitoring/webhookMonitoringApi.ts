import { axiosClient } from '@/api/axiosClient';
import type { WebhookFilters, WebhookMonitoringOverview } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/webhook-monitoring` on ormitech-api. Super admins only: the API refuses everyone else. */
/**
 * The API's `kind` filter does not list account notices yet and would refuse the request, so that one filter is not sent: it is applied here,
 * to the events the API returned. Every other filter, and the counts, still come from the API.
 */
export const ACCOUNT_NOTICE = 'account_notice';

export function toRequest(filters: WebhookFilters): { params: Record<string, string | number> } {
  const sent = Object.entries(filters).filter(([key, value]) => value && !(key === 'kind' && value === ACCOUNT_NOTICE));
  return { params: { limit: 100, ...Object.fromEntries(sent) } };
}

export function applyLocalFilters(overview: WebhookMonitoringOverview, filters: WebhookFilters): WebhookMonitoringOverview {
  return filters.kind === ACCOUNT_NOTICE ? { ...overview, events: overview.events.filter((event) => event.kind === ACCOUNT_NOTICE) } : overview;
}

export const webhookMonitoringApi = {
  overview: (filters: WebhookFilters) =>
    unwrap<WebhookMonitoringOverview>(axiosClient.get('/admin/webhook-monitoring', toRequest(filters))).then((overview) => applyLocalFilters(overview, filters)),
};
