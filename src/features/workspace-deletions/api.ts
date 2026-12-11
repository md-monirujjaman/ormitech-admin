import { axiosClient } from '@/api/axiosClient';
import type { DeletionFilter, DeletionList, WorkspaceDeletionDetail } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/workspace-deletions` on ormitech-api. Super admins only: the API refuses everyone else. */
export const workspaceDeletionsApi = {
  list: (filter: DeletionFilter) => unwrap<DeletionList>(axiosClient.get('/admin/workspace-deletions', { params: { filter } })),
  one: (id: string) => unwrap<WorkspaceDeletionDetail>(axiosClient.get(`/admin/workspace-deletions/${id}`)),
  /** At the owner's request. Refused once the 30 days have ended or the purge has started. */
  cancel: (id: string) => unwrap<unknown>(axiosClient.post(`/admin/workspace-deletions/${id}/cancel`)),
  /** Runs the purge now, skipping the back-off. Only for a workspace whose 30 days have ended. */
  retry: (id: string) => unwrap<{ status: string; step?: string }>(axiosClient.post(`/admin/workspace-deletions/${id}/retry`)),
};
