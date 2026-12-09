import { axiosClient } from '@/api/axiosClient';
import type { ApiKeyList, CreateKeyInput, CreatedKey, IntegrationRow } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/platform-api-keys` and `/admin/integrations` on ormitech-api. Super admins only. */
export const platformApiKeysApi = {
  list: () => unwrap<ApiKeyList>(axiosClient.get('/admin/platform-api-keys')),
  create: (input: CreateKeyInput) => unwrap<CreatedKey>(axiosClient.post('/admin/platform-api-keys', input)),
  revoke: (id: string) => unwrap<unknown>(axiosClient.delete(`/admin/platform-api-keys/${id}`)),
  integrations: () => unwrap<{ integrations: IntegrationRow[] }>(axiosClient.get('/admin/integrations')),
};
