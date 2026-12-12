import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import OrdersPage from '../pages/OrdersPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn() }, setAccessToken: vi.fn(), setUnauthorizedHandler: vi.fn(), setRefreshHandlers: vi.fn() }));
const http = axiosClient as unknown as Record<'get', Mock>;

const order = (n: number, overrides = {}) => ({
  id: `o${n}`,
  orderNumber: `ORM-2026-00000${n}`,
  status: 'pending',
  paymentStatus: 'unpaid',
  total: 1250,
  currency: 'BDT',
  customerName: `Customer ${n}`,
  customerPhone: '01700000000',
  createdAt: '2026-11-30T08:00:00.000Z',
  organizationId: `org${n}`,
  organizationName: `Workspace ${n}`,
  itemCount: 2,
  ...overrides,
});
const answer = (items: unknown[]) => ok({ items, statusCounts: [{ status: 'pending', count: 12 }, { status: 'delivered', count: 3 }], meta: { page: 1, limit: 25, total: items.length, totalPages: 1 } });
const renderPage = () => renderWithClient(<MemoryRouter><OrdersPage /></MemoryRouter>);

describe('Platform orders page', () => {
  it('lists orders from the orders endpoint, each linking to its workspace', async () => {
    http.get.mockResolvedValue(answer([order(1), order(2, { paymentStatus: 'paid', status: 'delivered' })]));
    renderPage();

    expect(await screen.findByText('ORM-2026-000001')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/orders', { params: { page: 1, search: undefined, status: undefined } });
    expect(screen.getByRole('link', { name: 'Workspace 1' }).getAttribute('href')).toBe('/organizations/org1');
    expect(screen.getAllByText('BDT 1,250')).toHaveLength(2);
  });

  it('filters by the status chip and shows platform-wide counts on the chips', async () => {
    http.get.mockResolvedValue(answer([order(1)]));
    renderPage();
    await screen.findByText('ORM-2026-000001');

    expect(screen.getByRole('button', { name: /All\s*15/ })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /delivered\s*3/ }));
    await waitFor(() => expect(http.get).toHaveBeenLastCalledWith('/admin/orders', { params: { page: 1, search: undefined, status: 'delivered' } }));
  });

  it('searches on the server after the typing pauses', async () => {
    http.get.mockResolvedValue(answer([order(1)]));
    renderPage();
    await screen.findByText('ORM-2026-000001');

    await userEvent.type(screen.getByLabelText('Search orders'), '0170');
    await waitFor(() => expect(http.get).toHaveBeenLastCalledWith('/admin/orders', { params: { page: 1, search: '0170', status: undefined } }));
  });

  it('says so when nothing matches, and shows the API error with a retry', async () => {
    http.get.mockResolvedValueOnce(answer([]));
    renderPage();
    expect(await screen.findByText('No orders found')).toBeTruthy();

    http.get.mockRejectedValue(apiFailure(500, 'Boom'));
    renderPage();
    expect(await screen.findByText("Couldn't load orders")).toBeTruthy();
  });
});
