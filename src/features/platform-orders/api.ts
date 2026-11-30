import { axiosClient } from '@/api/axiosClient';

/** Orders across every workspace, from `GET /admin/orders`. Read-only; never served from a fixture. */
export interface PlatformOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  currency: string;
  customerName: string;
  customerPhone: string | null;
  createdAt: string;
  organizationId: string;
  organizationName: string;
  itemCount: number;
}

export interface PlatformOrderPage {
  items: PlatformOrder[];
  /** For the whole platform, not the current filter, so the status chips always show where everything stands. */
  statusCounts: { status: string; count: number }[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface PlatformOrderQuery {
  page: number;
  search?: string;
  status?: string;
}

export const platformOrdersApi = {
  list: (params: PlatformOrderQuery) => axiosClient.get<{ data: PlatformOrderPage }>('/admin/orders', { params }).then((response) => response.data.data),
};
