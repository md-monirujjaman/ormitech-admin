import { axiosClient } from '@/api/axiosClient';
import type { AddonRequest, CatalogInput, CatalogItem, RequestStatus, UserSubscription } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** A user's plan and add-ons, and the add-on catalogue and requests, against ormitech-api. The API decides every value; nothing is defaulted here. */
export const addonsApi = {
  subscription: (userId: string) => unwrap<UserSubscription>(axiosClient.get(`/admin/users/${userId}/subscription`)),
  setPlan: (userId: string, planSlug: string) => unwrap<UserSubscription>(axiosClient.put(`/admin/users/${userId}/plan`, { planSlug })),
  grant: (userId: string, key: string, quantity: number, reason: string) =>
    unwrap<UserSubscription>(axiosClient.put(`/admin/users/${userId}/addons/${key}`, reason ? { quantity, reason } : { quantity })),
  revoke: (userId: string, key: string) => unwrap<UserSubscription>(axiosClient.delete(`/admin/users/${userId}/addons/${key}`)),

  catalog: () => unwrap<{ items: CatalogItem[] }>(axiosClient.get('/admin/addon-catalog')),
  saveCatalogItem: (key: string, input: CatalogInput) => unwrap<CatalogItem>(axiosClient.put(`/admin/addon-catalog/${key}`, input)),
  removeCatalogItem: (key: string) => unwrap<{ key: string; deleted: true }>(axiosClient.delete(`/admin/addon-catalog/${key}`)),

  requests: (status: RequestStatus) => unwrap<{ items: AddonRequest[] }>(axiosClient.get('/admin/addon-requests', { params: { status } })),
  answerRequest: (id: string, status: 'granted' | 'dismissed') => unwrap<{ id: string; status: string; handledAt: string }>(axiosClient.put(`/admin/addon-requests/${id}`, { status })),
};
