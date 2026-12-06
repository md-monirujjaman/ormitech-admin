import { axiosClient } from '@/api/axiosClient';
import type { SettingValue } from '@/features/platform-settings/types';
import type { BillingSetting, TaxCurrencyOverview } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/settings?group=billing` and `/admin/tax-currency` on ormitech-api. Super admins only: the API refuses everyone else. */
export const taxCurrencyApi = {
  settings: () => unwrap<BillingSetting[]>(axiosClient.get('/admin/settings', { params: { group: 'billing' } })),
  save: (key: string, value: SettingValue) => unwrap<BillingSetting>(axiosClient.put(`/admin/settings/${encodeURIComponent(key)}`, { value })),
  overview: () => unwrap<TaxCurrencyOverview>(axiosClient.get('/admin/tax-currency')),
};
