import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiMonitoringApi } from './apiMonitoringApi';
import type { MonitoringRange } from './types';

/** Refreshed every 30 seconds while the page is open: the counts move all the time. */
export const useApiMonitoring = (range: MonitoringRange, route?: string) =>
  useQuery({ queryKey: ['api-monitoring', range, route ?? ''], queryFn: () => apiMonitoringApi.overview(range, route), placeholderData: keepPreviousData, refetchInterval: 30_000 });
