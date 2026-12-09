import { axiosClient } from '@/api/axiosClient';
import type { PolicyInput, Priority, RuleInput, SlaOverview } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/sla` on ormitech-api. Super admins only: the API refuses everyone else. */
export const slaApi = {
  overview: () => unwrap<SlaOverview>(axiosClient.get('/admin/sla')),
  saveSetting: (key: string, value: string | boolean) => unwrap<unknown>(axiosClient.put(`/admin/sla/settings/${key}`, { value })),
  savePolicy: (priority: Priority, input: PolicyInput) => unwrap<unknown>(axiosClient.put(`/admin/sla/policies/${priority}`, input)),
  saveCategories: (mapping: Record<string, Priority | null>) => unwrap<unknown>(axiosClient.put('/admin/sla/categories', { mapping })),
  createRule: (input: RuleInput) => unwrap<unknown>(axiosClient.post('/admin/sla/rules', input)),
  updateRule: (id: string, input: Partial<RuleInput>) => unwrap<unknown>(axiosClient.patch(`/admin/sla/rules/${id}`, input)),
  deleteRule: (id: string) => unwrap<unknown>(axiosClient.delete(`/admin/sla/rules/${id}`)),
};
