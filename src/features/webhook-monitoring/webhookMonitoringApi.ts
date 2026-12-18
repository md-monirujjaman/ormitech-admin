import { axiosClient } from '@/api/axiosClient';
import type { WebhookFilters, WebhookMonitoringOverview } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/webhook-monitoring` on ormitech-api. Super admins only: the API refuses everyone else. Every filter, account notices included, is sent to the API. */
export const webhookMonitoringApi = {
  overview: (filters: WebhookFilters) => unwrap<WebhookMonitoringOverview>(axiosClient.get('/admin/webhook-monitoring', { params: { limit: 100, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) } })),
};
