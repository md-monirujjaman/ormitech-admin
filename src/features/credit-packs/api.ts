import { axiosClient } from '@/api/axiosClient';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

export interface CreditPack {
  id: string;
  name: string;
  credits: string;
  price: string;
  currency: string;
  badge: string | null;
  position: number;
  active: boolean;
}

export type SavePackInput = { name: string; credits: string; price: string; currency?: string; badge?: string; position?: number; active?: boolean };

export interface CreditOrder {
  id: string;
  organizationId: string;
  workspace: string;
  packName: string;
  credits: string;
  amount: string;
  currency: string;
  status: 'pending' | 'paid' | 'cancelled' | 'failed' | 'expired';
  provider: string;
  customerReference: string | null;
  settlementNote: string | null;
  paidAt: string | null;
  createdAt: string;
}

/** `/admin/billing/credit-packs` and `/admin/billing/credit-orders` on ormitech-api. Super admins only: the API refuses everyone else. */
export const creditPacksApi = {
  packs: () => unwrap<CreditPack[]>(axiosClient.get('/admin/billing/credit-packs')),
  createPack: (input: SavePackInput) => unwrap<CreditPack>(axiosClient.post('/admin/billing/credit-packs', input)),
  savePack: (id: string, input: SavePackInput) => unwrap<CreditPack>(axiosClient.put(`/admin/billing/credit-packs/${id}`, input)),
  removePack: (id: string) => unwrap<null>(axiosClient.delete(`/admin/billing/credit-packs/${id}`)),
  orders: (status: string) => unwrap<CreditOrder[]>(axiosClient.get('/admin/billing/credit-orders', { params: { status } })),
  settle: (id: string, note: string) => unwrap<unknown>(axiosClient.post(`/admin/billing/credit-orders/${id}/settle`, { note })),
  cancel: (id: string) => unwrap<unknown>(axiosClient.post(`/admin/billing/credit-orders/${id}/cancel`)),
};
