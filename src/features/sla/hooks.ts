import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { slaApi } from './slaApi';
import type { PolicyInput, Priority, RuleInput } from './types';

const KEY = ['sla'] as const;

/** Refreshed every minute while open: the waiting times move. */
export const useSla = () => useQuery({ queryKey: KEY, queryFn: slaApi.overview, refetchInterval: 60_000 });

function useInvalidating<TInput>(fn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

export const useSaveSlaSetting = () => useInvalidating(({ key, value }: { key: string; value: string | boolean }) => slaApi.saveSetting(key, value));
export const useSavePolicy = () => useInvalidating(({ priority, input }: { priority: Priority; input: PolicyInput }) => slaApi.savePolicy(priority, input));
export const useSaveCategories = () => useInvalidating((mapping: Record<string, Priority | null>) => slaApi.saveCategories(mapping));
export const useCreateRule = () => useInvalidating((input: RuleInput) => slaApi.createRule(input));
export const useUpdateRule = () => useInvalidating(({ id, input }: { id: string; input: Partial<RuleInput> }) => slaApi.updateRule(id, input));
export const useDeleteRule = () => useInvalidating((id: string) => slaApi.deleteRule(id));
