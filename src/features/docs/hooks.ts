import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { docsApi } from './docsApi';
import type { CreatePageInput, CreateSectionInput, ReorderInput, UpdatePageInput, UpdateSectionInput } from './types';

const KEY = ['docs'] as const;

export function useDocsTree() {
  return useQuery({ queryKey: [...KEY, 'tree'], queryFn: docsApi.tree });
}

export function useDocIcons() {
  return useQuery({ queryKey: [...KEY, 'icons'], queryFn: docsApi.icons, staleTime: Number.POSITIVE_INFINITY });
}

export function useDocPage(id: string | null) {
  return useQuery({ queryKey: [...KEY, 'page', id], queryFn: () => docsApi.page(id as string), enabled: id !== null });
}

function useInvalidating<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }) });
}

export const useCreateSection = () => useInvalidating((input: CreateSectionInput) => docsApi.createSection(input));
export const useUpdateSection = () => useInvalidating(({ id, input }: { id: string; input: UpdateSectionInput }) => docsApi.updateSection(id, input));
export const useDeleteSection = () => useInvalidating((id: string) => docsApi.deleteSection(id));
export const useCreatePage = () => useInvalidating((input: CreatePageInput) => docsApi.createPage(input));
export const useUpdatePage = () => useInvalidating(({ id, input }: { id: string; input: UpdatePageInput }) => docsApi.updatePage(id, input));
export const useDeletePage = () => useInvalidating((id: string) => docsApi.deletePage(id));
export const useReorderDocs = () => useInvalidating((input: ReorderInput) => docsApi.reorder(input));
export const useUploadDocImage = () => useMutation({ mutationFn: (file: File) => docsApi.uploadImage(file) });
export const usePublishSection = () => useInvalidating((id: string) => docsApi.publishSection(id));
export const useUnpublishPage = () => useInvalidating((id: string) => docsApi.unpublishPage(id));
export const useArchivePage = () => useInvalidating((id: string) => docsApi.archivePage(id));
export const useRestoreRevision = () => useInvalidating(({ id, revisionId }: { id: string; revisionId: string }) => docsApi.restoreRevision(id, revisionId));

export function useDocRevisions(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...KEY, 'revisions', id], queryFn: () => docsApi.revisions(id), enabled });
}

export function useDocRevision(id: string, revisionId: string | null) {
  return useQuery({ queryKey: [...KEY, 'revision', id, revisionId], queryFn: () => docsApi.revision(id, revisionId as string), enabled: revisionId !== null });
}

/** Run when asked for, and again on every ask: the answer changes as pages are edited. */
export function useLinkCheck(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, 'check'], queryFn: docsApi.checkLinks, enabled, staleTime: 0 });
}
