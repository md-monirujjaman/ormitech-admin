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
  status: 'pending' | 'paid' | 'cancelled' | 'failed' | 'expired' | 'refunded';
  provider: string;
  customerReference: string | null;
  settlementNote: string | null;
  /** Why a payment failed (the gateway's own words, our category, a filtered part of its answer). Null for an order that did not fail, or failed before this was kept. */
  failureCode: string | null;
  failureMessage: string | null;
  failureDetail: Record<string, string | number | boolean> | null;
  failedAt: string | null;
  providerPaymentId: string | null;
  termsVersion: string | null;
  refundNote: string | null;
  refundedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PaymentGateway {
  key: string;
  label: string;
  enabled: boolean;
  mode: 'sandbox' | 'live';
  position: number;
  customerPaysFee: boolean;
  /** The server has the credentials this gateway needs for its current mode. The credentials themselves are never sent here. */
  configured: boolean;
  requiresCustomerPhone: boolean;
  wholeAmountsOnly: boolean;
}

export type SaveGatewayInput = { enabled: boolean; mode: 'sandbox' | 'live'; customerPaysFee: boolean; position: number };

/** `/admin/billing/credit-packs` and `/admin/billing/credit-orders` on ormitech-api. Super admins only: the API refuses everyone else. */
export const creditPacksApi = {
  packs: () => unwrap<CreditPack[]>(axiosClient.get('/admin/billing/credit-packs')),
  createPack: (input: SavePackInput) => unwrap<CreditPack>(axiosClient.post('/admin/billing/credit-packs', input)),
  savePack: (id: string, input: SavePackInput) => unwrap<CreditPack>(axiosClient.put(`/admin/billing/credit-packs/${id}`, input)),
  removePack: (id: string) => unwrap<null>(axiosClient.delete(`/admin/billing/credit-packs/${id}`)),
  orders: (status: string) => unwrap<CreditOrder[]>(axiosClient.get('/admin/billing/credit-orders', { params: { status } })),
  settle: (id: string, note: string) => unwrap<unknown>(axiosClient.post(`/admin/billing/credit-orders/${id}/settle`, { note })),
  refund: (id: string, note: string) => unwrap<unknown>(axiosClient.post(`/admin/billing/credit-orders/${id}/refund`, { note })),
  gateways: () => unwrap<PaymentGateway[]>(axiosClient.get('/admin/billing/payment-gateways')),
  saveGateway: (key: string, input: SaveGatewayInput) => unwrap<PaymentGateway[]>(axiosClient.put(`/admin/billing/payment-gateways/${key}`, input)),
  testGateway: (key: string) => unwrap<{ ok: boolean; message: string }>(axiosClient.post(`/admin/billing/payment-gateways/${key}/test`)),
  cancel: (id: string) => unwrap<unknown>(axiosClient.post(`/admin/billing/credit-orders/${id}/cancel`)),
};
