import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { databaseApi } from './databaseApi';
import type { RestoreCheckInput } from './types';

const KEY = ['database-backups'] as const;

export const useDatabaseOverview = () => useQuery({ queryKey: KEY, queryFn: databaseApi.overview });

export function useRecordRestoreCheck() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: RestoreCheckInput) => databaseApi.recordRestoreCheck(input), onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}
