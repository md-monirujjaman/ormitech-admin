import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { analyticsApi } from './analyticsApi';

export const useAnalytics = (from: string, to: string) =>
  useQuery({ queryKey: ['analytics', from, to], queryFn: () => analyticsApi.report(from, to), placeholderData: keepPreviousData, staleTime: 60_000 });
