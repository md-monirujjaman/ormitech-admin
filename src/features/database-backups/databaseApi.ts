import { axiosClient } from '@/api/axiosClient';
import type { DatabaseOverview, RestoreCheck, RestoreCheckInput } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/database` on ormitech-api. Super admins only: the API refuses everyone else. */
export const databaseApi = {
  overview: () => unwrap<DatabaseOverview>(axiosClient.get('/admin/database')),
  recordRestoreCheck: (input: RestoreCheckInput) => unwrap<RestoreCheck>(axiosClient.post('/admin/database/restore-checks', input)),
};
