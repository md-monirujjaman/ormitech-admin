import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addonsApi } from './api';
import type { CatalogInput, RequestStatus } from './types';

export const addonKeys = {
  all: ['addons'] as const,
  subscription: (userId: string) => ['addons', 'subscription', userId] as const,
  catalog: ['addons', 'catalog'] as const,
  requests: (status: RequestStatus) => ['addons', 'requests', status] as const,
};

export const useUserSubscription = (userId: string) =>
  useQuery({ queryKey: addonKeys.subscription(userId), queryFn: () => addonsApi.subscription(userId), retry: false });
export const useAddonCatalog = () => useQuery({ queryKey: addonKeys.catalog, queryFn: addonsApi.catalog, retry: false });
export const useAddonRequests = (status: RequestStatus) => useQuery({ queryKey: addonKeys.requests(status), queryFn: () => addonsApi.requests(status), retry: false });

/** After any change everything the add-on screens show is read again, so they show what the database holds and not what was typed. */
function useChange<TInput>(run: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: addonKeys.all });
      // A plan change also moves credit and every workspace of the user, which other screens show.
      await queryClient.invalidateQueries({ queryKey: ['credit-system'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-users'] });
    },
  });
}

export const useSetUserPlan = () => useChange((input: { userId: string; planSlug: string }) => addonsApi.setPlan(input.userId, input.planSlug));
export const useGrantAddon = () => useChange((input: { userId: string; key: string; quantity: number; reason: string }) => addonsApi.grant(input.userId, input.key, input.quantity, input.reason));
export const useRevokeAddon = () => useChange((input: { userId: string; key: string }) => addonsApi.revoke(input.userId, input.key));
export const useSaveCatalogItem = () => useChange((input: { key: string; body: CatalogInput }) => addonsApi.saveCatalogItem(input.key, input.body));
export const useRemoveCatalogItem = () => useChange((key: string) => addonsApi.removeCatalogItem(key));
export const useAnswerRequest = () => useChange((input: { id: string; status: 'granted' | 'dismissed' }) => addonsApi.answerRequest(input.id, input.status));
