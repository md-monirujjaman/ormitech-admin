import { screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import PlanPurchasesPage from '../pages/PlanPurchasesPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn() } }));
const http = axiosClient as unknown as Record<'get', Mock>;
const row = (patch = {}) => ({ id: 'o1', organizationId: 'w1', organizationName: 'Alpha Shop', type: 'new', planName: 'Growth', billingInterval: 'monthly', amount: '9480.00', currency: 'BDT', status: 'paid', provider: 'paystation', paidAt: '2026-12-29T10:00:00.000Z', ...patch });
const open = (list: 'new' | 'renew') => renderWithClient(<MemoryRouter><PlanPurchasesPage list={list} /></MemoryRouter>);

beforeEach(() => {
  http.get.mockReset();
  http.get.mockImplementation(async (_path: string, { params }: { params: { list: string } }) =>
    ok(
      params.list === 'new'
        ? { items: [row(), row({ id: 'o2', organizationName: 'Beta Shop', type: 'upgrade', planName: 'Growth plan (monthly)' })], totals: [{ currency: 'BDT', amount: '18960.00', count: 2 }], total: 2, page: 1, pageSize: 25 }
        : { items: [row({ id: 'o3', organizationName: 'Gamma Shop', type: 'renew', amount: '2000.00' })], totals: [{ currency: 'BDT', amount: '2000.00', count: 1 }], total: 1, page: 1, pageSize: 25 },
    ),
  );
});

describe('plan purchase lists', () => {
  it('shows new purchases with their own total, an upgrade labelled as one', async () => {
    open('new');
    expect(await screen.findByText('Alpha Shop')).toBeTruthy();
    expect(screen.getByText('Upgrade')).toBeTruthy();
    expect(screen.getByText('18960.00')).toBeTruthy();
    expect(screen.queryByText('Gamma Shop')).toBeNull();
    // The interval is written once, also when the plan name already ends with it.
    expect(screen.getByText('Growth (monthly)')).toBeTruthy();
    expect(screen.getByText('Growth plan (monthly)')).toBeTruthy();
  });

  it('shows renewals apart, with their own total', async () => {
    open('renew');
    expect(await screen.findByText('Gamma Shop')).toBeTruthy();
    expect(screen.getByText('1 payment')).toBeTruthy();
    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/admin/billing/plan-purchases', { params: { list: 'renew', page: 1, pageSize: 25 } }));
  });
});
