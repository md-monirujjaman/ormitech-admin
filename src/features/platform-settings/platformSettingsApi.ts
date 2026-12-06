import { axiosClient } from '@/api/axiosClient';
import type { FeatureFlag, FeatureFlagInput, MaintenanceInput, MaintenanceState, PlatformSetting, SettingValue, SystemConfiguration } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/settings`, `/admin/maintenance`, `/admin/feature-flags` and `/admin/system-configuration` on ormitech-api. Super admins only: the API refuses everyone else. */
export const platformSettingsApi = {
  settings: () => unwrap<PlatformSetting[]>(axiosClient.get('/admin/settings')),
  saveSetting: (key: string, value: SettingValue) => unwrap<PlatformSetting>(axiosClient.put(`/admin/settings/${encodeURIComponent(key)}`, { value })),
  maintenance: () => unwrap<MaintenanceState>(axiosClient.get('/admin/maintenance')),
  setMaintenance: (input: MaintenanceInput) => unwrap<MaintenanceState>(axiosClient.put('/admin/maintenance', input)),
  configuration: () => unwrap<SystemConfiguration>(axiosClient.get('/admin/system-configuration')),
  flags: () => unwrap<FeatureFlag[]>(axiosClient.get('/admin/feature-flags')),
  createFlag: (input: FeatureFlagInput) => unwrap<FeatureFlag>(axiosClient.post('/admin/feature-flags', input)),
  updateFlag: (id: string, input: FeatureFlagInput) => unwrap<FeatureFlag>(axiosClient.patch(`/admin/feature-flags/${id}`, input)),
  removeFlag: (id: string) => unwrap<null>(axiosClient.delete(`/admin/feature-flags/${id}`)),
};
