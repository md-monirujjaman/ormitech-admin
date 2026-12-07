import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { twoFactorApi } from './twoFactorApi';
import type { SecondFactorInput } from './types';

const KEYS = { status: ['two-factor', 'status'] as const, policy: ['two-factor', 'policy'] as const };

export const useTwoFactorStatus = () => useQuery({ queryKey: KEYS.status, queryFn: twoFactorApi.status });
export const useTwoFactorPolicy = (enabled: boolean) => useQuery({ queryKey: KEYS.policy, queryFn: twoFactorApi.policy, enabled });

function useRefreshing<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['two-factor'] }) });
}

export const useStartEnrollment = () => useMutation({ mutationFn: (currentPassword: string) => twoFactorApi.start(currentPassword) });
export const useConfirmEnrollment = () => useRefreshing((code: string) => twoFactorApi.confirm(code));
export const useRegenerateCodes = () => useRefreshing((input: SecondFactorInput) => twoFactorApi.regenerate(input));
export const useDisableTwoFactor = () => useRefreshing((input: SecondFactorInput) => twoFactorApi.disable(input));
export const useSetRequired = () => useRefreshing(({ required, confirm }: { required: boolean; confirm: boolean }) => twoFactorApi.setRequired(required, confirm));
