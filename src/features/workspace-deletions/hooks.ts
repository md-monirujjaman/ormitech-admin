import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { workspaceDeletionsApi } from './api';
import type { DeletionFilter } from './types';

const KEY = ['workspace-deletions'] as const;

export const useWorkspaceDeletions = (filter: DeletionFilter) => useQuery({ queryKey: [...KEY, 'list', filter], queryFn: () => workspaceDeletionsApi.list(filter) });
export const useWorkspaceDeletion = (id: string | null) => useQuery({ queryKey: [...KEY, 'one', id], queryFn: () => workspaceDeletionsApi.one(id!), enabled: id !== null });

export function useCancelDeletion() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (id: string) => workspaceDeletionsApi.cancel(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

export function useRetryPurge() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (id: string) => workspaceDeletionsApi.retry(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}
