import { axiosClient } from '@/api/axiosClient';
import type { LogFilters, LogsResponse } from './types';

/** `/admin/application-logs` on ormitech-api. Super admins only. */
export const applicationLogsApi = {
  list: (filters: LogFilters) =>
    axiosClient
      .get('/admin/application-logs', { params: { limit: 200, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) } })
      .then((response) => response.data.data as LogsResponse),
};
