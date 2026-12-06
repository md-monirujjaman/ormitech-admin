import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { refundsApi } from './refundsApi';
import type { RecordRefundInput, RefundStatus } from './types';

const KEY = ['refunds'] as const;

export const useRefunds = (status?: RefundStatus) =>
  useInfiniteQuery({ queryKey: [...KEY, 'list', status ?? 'all'], queryFn: ({ pageParam }) => refundsApi.list(status, pageParam), initialPageParam: undefined as string | undefined, getNextPageParam: (last) => last.next ?? undefined });

export const useRefundablePayments = (query: string, enabled: boolean) => useQuery({ queryKey: [...KEY, 'refundable', query], queryFn: () => refundsApi.refundable(query), enabled });

export function useRecordRefund() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: RecordRefundInput) => refundsApi.record(input), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

export function useReverseRefund() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string }) => refundsApi.reverse(id, reason), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}
