import { axiosClient } from '@/api/axiosClient';
import type { RecordRefundInput, RefundablePayment, RefundRow, RefundStatus, RefundsPage } from './types';

const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

/** `/admin/refunds` on ormitech-api. Super admins only: the API refuses everyone else. Nothing here sends money. */
export const refundsApi = {
  list: (status?: RefundStatus, before?: string) => unwrap<RefundsPage>(axiosClient.get('/admin/refunds', { params: { limit: 50, ...(status ? { status } : {}), ...(before ? { before } : {}) } })),
  refundable: (query: string) => unwrap<RefundablePayment[]>(axiosClient.get('/admin/refunds/refundable-payments', { params: query ? { query } : {} })),
  record: (input: RecordRefundInput) => unwrap<{ refund: RefundRow; replay: boolean }>(axiosClient.post('/admin/refunds', input)),
  reverse: (id: string, reason: string) => unwrap<RefundRow>(axiosClient.post(`/admin/refunds/${id}/reverse`, { reason })),
};
