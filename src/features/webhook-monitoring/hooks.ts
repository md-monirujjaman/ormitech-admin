import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { webhookMonitoringApi } from './webhookMonitoringApi';
import type { WebhookFilters } from './types';

/** Refreshed every 30 seconds while the page is open. */
export const useWebhookMonitoring = (filters: WebhookFilters) =>
  useQuery({ queryKey: ['webhook-monitoring', filters], queryFn: () => webhookMonitoringApi.overview(filters), placeholderData: keepPreviousData, refetchInterval: 30_000 });
