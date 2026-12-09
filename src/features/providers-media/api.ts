import { axiosClient } from '@/api/axiosClient';
import type { EmailProvider, EmailVerifyResult, MediaDetail, MediaFilters, MediaPage } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

const clean = (filters: MediaFilters) => {
  const params: Record<string, string | number> = { page: filters.page, limit: 25 };
  if (filters.search) params.search = filters.search;
  if (filters.kind) params.kind = filters.kind;
  if (filters.category) params.category = filters.category;
  if (filters.scan) params.scan = filters.scan;
  if (filters.from) params.from = new Date(`${filters.from}T00:00:00`).toISOString();
  if (filters.to) params.to = new Date(`${filters.to}T23:59:59`).toISOString();
  return params;
};

/** `/admin/providers/email` and `/admin/media` on ormitech-api. Super admins only. No credential or storage address is ever in these responses. */
export const providersMediaApi = {
  email: () => unwrap<EmailProvider>(axiosClient.get('/admin/providers/email')),
  verifyEmail: () => unwrap<EmailVerifyResult>(axiosClient.post('/admin/providers/email/verify')),
  media: (filters: MediaFilters) => unwrap<MediaPage>(axiosClient.get('/admin/media', { params: clean(filters) })),
  mediaDetail: (id: string) => unwrap<MediaDetail>(axiosClient.get(`/admin/media/${id}`)),
  mediaPreview: (id: string) => axiosClient.get<Blob>(`/admin/media/${id}/preview`, { responseType: 'blob' }).then((response) => response.data),
  deleteMedia: (id: string, confirmName: string) => unwrap<unknown>(axiosClient.delete(`/admin/media/${id}`, { data: { confirmName } })),
};
