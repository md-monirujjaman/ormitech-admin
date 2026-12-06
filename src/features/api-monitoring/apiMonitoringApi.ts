import { axiosClient } from '@/api/axiosClient';
import type { ApiMonitoringOverview, MonitoringRange } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/api-monitoring` on ormitech-api. Super admins only: the API refuses everyone else. */
export const apiMonitoringApi = {
  overview: (range: MonitoringRange, route?: string) => unwrap<ApiMonitoringOverview>(axiosClient.get('/admin/api-monitoring', { params: { range, ...(route ? { route } : {}) } })),
};
