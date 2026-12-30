import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { axiosClient } from '@/api/axiosClient';

export type PurchaseList = 'new' | 'renew';
export type PurchaseType = 'new' | 'upgrade' | 'downgrade' | 'renew';

export interface PlanPurchase {
  id: string;
  organizationId: string;
  organizationName: string | null;
  type: PurchaseType;
  planName: string;
  billingInterval: string | null;
  /** Decimal text, as the payment stored it. */
  amount: string;
  currency: string;
  status: string;
  provider: string | null;
  paidAt: string | null;
}

export interface PlanPurchasePage {
  items: PlanPurchase[];
  /** Of the whole list, not of the page shown. */
  totals: { currency: string; amount: string; count: number }[];
  total: number;
  page: number;
  pageSize: number;
}

export const PAGE_SIZE = 25;

/** `GET /admin/billing/plan-purchases` on ormitech-api: the plan payments that went through, first purchases and renewals apart. */
export const usePlanPurchases = (list: PurchaseList, page: number, query: string) =>
  useQuery({
    queryKey: ['plan-purchases', list, page, query],
    queryFn: () =>
      axiosClient
        .get<{ data: PlanPurchasePage }>('/admin/billing/plan-purchases', { params: { list, page, pageSize: PAGE_SIZE, ...(query ? { query } : {}) } })
        .then((response) => response.data.data),
    placeholderData: keepPreviousData,
    retry: false,
  });
