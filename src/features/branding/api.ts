import { axiosClient } from '@/api/axiosClient';

export type Group = 'branding' | 'localization';

export interface GroupSetting {
  key: string;
  type: 'string' | 'boolean';
  label: string;
  description: string;
  value: string | boolean;
  default: string | boolean;
  isCustom: boolean;
}

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/settings?group=` and `/admin/settings/:key` on ormitech-api. Super admins only. The API checks every value again, including that the default language stays enabled. */
export const brandingApi = {
  list: (group: Group) => unwrap<GroupSetting[]>(axiosClient.get('/admin/settings', { params: { group } })),
  save: (key: string, value: string | boolean) => unwrap<GroupSetting>(axiosClient.put(`/admin/settings/${encodeURIComponent(key)}`, { value })),
};
