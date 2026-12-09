import { axiosClient } from '@/api/axiosClient';
import type { AnalyticsReport } from './types';

/** `/admin/analytics` on ormitech-api. Super admins only: the API refuses everyone else. */
export const analyticsApi = {
  report: (from: string, to: string) => axiosClient.get('/admin/analytics', { params: { from, to } }).then((response) => response.data.data as AnalyticsReport),
};
