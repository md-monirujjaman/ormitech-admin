import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { aiObservabilityApi } from './aiObservabilityApi';
import type { LogFilters, UsageFilters } from './types';

export const useUsageOverview = (filters: UsageFilters) =>
  useQuery({ queryKey: ['ai-observability', 'usage', filters], queryFn: () => aiObservabilityApi.usage(filters), placeholderData: keepPreviousData });

export const useAiLogs = (filters: LogFilters) =>
  useInfiniteQuery({
    queryKey: ['ai-observability', 'logs', filters],
    queryFn: ({ pageParam }) => aiObservabilityApi.logs(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
