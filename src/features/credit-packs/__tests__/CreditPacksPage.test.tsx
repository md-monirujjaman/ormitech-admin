import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import TaxCurrencyPage from '@/features/tax-currency/pages/TaxCurrencyPage';
import CreditPacksPage from '../pages/CreditPacksPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => true }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put', Mock>;

const gateways = [
  { key: 'paystation', label: 'PayStation', enabled: false, mode: 'sandbox', position: 10, customerPaysFee: false, configured: true, requiresCustomerPhone: true, wholeAmountsOnly: true },
  { key: 'manual', label: 'Manual payment', enabled: true, mode: 'live', position: 90, customerPaysFee: false, configured: true, requiresCustomerPhone: false, wholeAmountsOnly: false },
];
const pack = { id: 'p1', name: 'Popular', credits: '5000.00000000', price: '2199.00', currency: 'BDT', badge: 'Best value', position: 1, active: true };
const order = { failureCode: null, failureMessage: null, failureDetail: null, failedAt: null, id: 'o1', organizationId: 'g1', workspace: 'Acme', packName: 'Popular', credits: '5000.00000000', amount: '2199.00', currency: 'BDT', status: 'pending', provider: 'manual', customerReference: 'BKX1', settlementNote: null, providerPaymentId: null, termsVersion: null, refundNote: null, refundedAt: null, paidAt: null, createdAt: '2026-12-15T00:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  http.get.mockImplementation((url: string) => Promise.resolve(ok(url.includes('payment-gateways') ? gateways : url.includes('credit-orders') ? [order] : [pack])));
});

describe('CreditPacksPage', () => {
  it('lists packs and pending orders, creates a pack, and confirms an order with a note', async () => {
    http.post.mockResolvedValue(ok({}));
    vi.spyOn(window, 'prompt').mockReturnValue('bKash BKX1 checked');
    renderWithClient(<MemoryRouter><CreditPacksPage /></MemoryRouter>);
    expect(await screen.findByText('Acme')).toBeTruthy();
    expect(screen.getByText('Best value')).toBeTruthy();

    await userEvent.type(screen.getByLabelText('Pack name'), 'Mini');
    await userEvent.type(screen.getByLabelText('Credits'), '100');
    await userEvent.type(screen.getByLabelText('Price'), '99');
    await userEvent.click(screen.getByRole('button', { name: 'Add pack' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/billing/credit-packs', expect.objectContaining({ name: 'Mini', credits: '100', price: '99', currency: 'BDT' })));

    await userEvent.click(screen.getByRole('button', { name: 'Confirm payment' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/billing/credit-orders/o1/settle', { note: 'bKash BKX1 checked' }));
  });

  it('shows why a failed payment failed: the category, the gateway\'s words and the filtered detail', async () => {
    const failed = { ...order, status: 'failed', provider: 'paystation', failureCode: 'online_transactions_off', failureMessage: 'E-commerce transaction not permitted', failureDetail: { trx_status: 'failed', payment_method: 'visa' }, failedAt: '2026-12-20T10:00:00Z' };
    http.get.mockImplementation((url: string) => Promise.resolve(ok(url.includes('payment-gateways') ? gateways : url.includes('credit-orders') ? [failed, { ...order, id: 'o2', status: 'failed' }] : [pack])));
    renderWithClient(<MemoryRouter><CreditPacksPage /></MemoryRouter>);
    await screen.findAllByTestId('order-failure');
    const [reason, none] = screen.getAllByTestId('order-failure');
    expect(reason!.textContent).toContain('Online transactions off on the card');
    expect(reason!.textContent).toContain('E-commerce transaction not permitted');
    expect(reason!.textContent).toContain('payment_method: visa');
    expect(none!.textContent).toContain('Reason not given by the gateway');
    expect(none!.textContent).toContain('No reason was kept');
  });
});

describe('payment methods', () => {
  it('are switched on in the billing settings, in the mode chosen, and tested there', async () => {
    http.get.mockImplementation((url: string) => (url.includes('payment-gateways') ? Promise.resolve(ok(gateways)) : new Promise(() => undefined)));
    http.put.mockResolvedValue(ok(gateways.map((g) => (g.key === 'paystation' ? { ...g, enabled: true } : g))));
    http.post.mockResolvedValue(ok({ ok: true, message: 'PayStation sandbox accepted the credentials.' }));
    renderWithClient(<MemoryRouter><TaxCurrencyPage /></MemoryRouter>);
    expect(await screen.findByText('PayStation')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('PayStation sandbox accepted the credentials.')).toBeTruthy();
    expect(http.post).toHaveBeenCalledWith('/admin/billing/payment-gateways/paystation/test');
    await userEvent.click(screen.getAllByRole('button', { name: 'Switch on' })[0]!);
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/billing/payment-gateways/paystation', { enabled: true, mode: 'sandbox', customerPaysFee: false, position: 10 }));
  });
});
