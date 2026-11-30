import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { platformUsersApi, type PlatformUserQuery } from './api';

export function usePlatformUsers(params: PlatformUserQuery) {
  return useQuery({
    queryKey: queryKeys.platformUsers.list(params),
    queryFn: () => platformUsersApi.list(params),
    placeholderData: keepPreviousData,
  });
}
