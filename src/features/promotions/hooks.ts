import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { promotionsApi } from './api';

export const useCoupons = () => useQuery({ queryKey: ['promotions', 'coupons'], queryFn: promotionsApi.coupons });
export const useAffiliates = () => useQuery({ queryKey: ['promotions', 'affiliates'], queryFn: promotionsApi.affiliates });

/** Any change reloads its page's data. `scope` is 'coupons' or 'affiliates'. */
export function usePromotionAction<TInput>(scope: 'coupons' | 'affiliates', fn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['promotions', scope] }) });
}
