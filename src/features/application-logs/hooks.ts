import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { applicationLogsApi } from './applicationLogsApi';
import type { LogFilters } from './types';

/** Refreshed every 15 seconds while the page is open. */
export const useApplicationLogs = (filters: LogFilters) =>
  useQuery({ queryKey: ['application-logs', filters], queryFn: () => applicationLogsApi.list(filters), placeholderData: keepPreviousData, refetchInterval: 15_000 });
