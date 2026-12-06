import { axiosClient } from '@/api/axiosClient';
import type { LoginHistory, LoginOutcome } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/login-history` on ormitech-api. Super admins only: the API refuses everyone else. */
export const loginHistoryApi = {
  list: (outcome?: LoginOutcome, before?: string) => unwrap<LoginHistory>(axiosClient.get('/admin/login-history', { params: { limit: 50, ...(outcome ? { outcome } : {}), ...(before ? { before } : {}) } })),
};
