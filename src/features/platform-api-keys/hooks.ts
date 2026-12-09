import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { platformApiKeysApi } from './api';
import type { CreateKeyInput } from './types';

const KEY = ['platform-api-keys'] as const;

export const useApiKeys = () => useQuery({ queryKey: KEY, queryFn: platformApiKeysApi.list });
export const useIntegrations = () => useQuery({ queryKey: ['integrations'], queryFn: platformApiKeysApi.integrations });

export function useCreateApiKey() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: CreateKeyInput) => platformApiKeysApi.create(input), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (id: string) => platformApiKeysApi.revoke(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}
