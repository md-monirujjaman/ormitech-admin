import { axiosClient } from '@/api/axiosClient';
import type { AiLogsPage, LogFilters, UsageFilters, UsageOverview } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** Only the filters that are set go on the query string. */
const params = (filters: Record<string, string | undefined>) => Object.fromEntries(Object.entries(filters).filter(([, value]) => value));

/** `/admin/ai/usage-costs` and `/admin/ai/logs` on ormitech-api. Super admins only: the API refuses everyone else. */
export const aiObservabilityApi = {
  usage: (filters: UsageFilters) => unwrap<UsageOverview>(axiosClient.get('/admin/ai/usage-costs', { params: params({ ...filters }) })),
  logs: (filters: LogFilters, before?: string) => unwrap<AiLogsPage>(axiosClient.get('/admin/ai/logs', { params: params({ ...filters, limit: '50', before }) })),
};
