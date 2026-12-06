import { useInfiniteQuery } from '@tanstack/react-query';
import { loginHistoryApi } from './loginHistoryApi';
import type { LoginOutcome } from './types';

export const useLoginHistory = (outcome?: LoginOutcome) =>
  useInfiniteQuery({
    queryKey: ['login-history', outcome ?? 'all'],
    queryFn: ({ pageParam }) => loginHistoryApi.list(outcome, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });
