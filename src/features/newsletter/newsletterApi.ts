import { axiosClient } from '@/api/axiosClient';

export interface Subscriber { id: string; email: string; status: 'subscribed' | 'unsubscribed'; source: string; consentedAt: string; unsubscribedAt: string | null }
export interface SubscriberList { items: Subscriber[]; total: number; counts: { subscribed: number; unsubscribed: number } }
export interface Campaign { id: string; subject: string; status: 'sending' | 'done' | 'failed'; total: number; sent: number; failed: number; createdAt: string; finishedAt: string | null }

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** The footer newsletter list (`/admin/newsletter`). */
export const newsletterApi = {
  list: (params: { status?: string; q?: string; limit: number; offset: number }) => unwrap<SubscriberList>(axiosClient.get('/admin/newsletter/subscribers', { params })),
  exportAll: () => unwrap<Subscriber[]>(axiosClient.get('/admin/newsletter/export')),
  import: (emails: string[]) => unwrap<{ added: number; alreadyThere: number; invalid: number }>(axiosClient.post('/admin/newsletter/import', { emails })),
  setStatus: (id: string, status: 'subscribed' | 'unsubscribed') => unwrap<Subscriber>(axiosClient.patch(`/admin/newsletter/subscribers/${id}`, { status })),
  campaigns: () => unwrap<Campaign[]>(axiosClient.get('/admin/newsletter/campaigns')),
  send: (input: { subject: string; message: string }) => unwrap<Campaign>(axiosClient.post('/admin/newsletter/campaigns', input)),
};
