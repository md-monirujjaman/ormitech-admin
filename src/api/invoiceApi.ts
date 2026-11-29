import { axiosClient } from './axiosClient';
import type { Paginated } from '@/types/api';
import type { Invoice, InvoiceListParams } from '@/types/billing';

/**
 * Invoice records on ormitech-api (list and void). Creating, issuing and paying an invoice go through `billingApi`.
 */
const unwrap = <T>(promise: Promise<{ data: { data: T } }>) => promise.then((response) => response.data.data);

export const invoiceApi = {
  list: (params: InvoiceListParams) => unwrap<Paginated<Invoice>>(axiosClient.get('/admin/invoices', { params })),

  void: (id: string) => unwrap<Invoice>(axiosClient.patch(`/admin/invoices/${id}/void`)),

};
