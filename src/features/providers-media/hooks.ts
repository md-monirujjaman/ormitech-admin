import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { providersMediaApi } from './api';
import type { MediaFilters } from './types';

export const useEmailProvider = () => useQuery({ queryKey: ['providers', 'email'], queryFn: providersMediaApi.email });
export const useMedia = (filters: MediaFilters) => useQuery({ queryKey: ['media', filters], queryFn: () => providersMediaApi.media(filters), placeholderData: keepPreviousData });
export const useMediaDetail = (id: string | null) => useQuery({ queryKey: ['media', 'detail', id], queryFn: () => providersMediaApi.mediaDetail(id!), enabled: id !== null });

export function useVerifyEmail() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: providersMediaApi.verifyEmail, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['providers', 'email'] }) });
}

export function useDeleteMedia() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ id, confirmName }: { id: string; confirmName: string }) => providersMediaApi.deleteMedia(id, confirmName), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['media'] }) });
}
