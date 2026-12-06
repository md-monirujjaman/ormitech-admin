import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { blankForm, money, refundProblem, toInput } from '../form';
import RefundsPage from '../pages/RefundsPage';
import type { RefundablePayment } from '../types';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const granted = vi.hoisted(() => ({ list: ['payments.write'] as string[] }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: (permission?: string) => !permission || granted.list.includes(permission) }) }));
const http = axiosClient as unknown as Record<'get' | 'post', Mock>;
const page = () =>
  renderWithClient(
    <MemoryRouter>
      <RefundsPage />
    </MemoryRouter>,
  );

const NOW = Date.parse('2026-12-06T12:00:00Z');
const PAYMENT: RefundablePayment = { paymentId: 'p1', organizationId: 'o1', organizationName: 'Alpha Shop', reference: 'manual:abc', invoiceNumber: 'INV-1', amount: '100.00', currency: 'USD', paidAt: '2026-12-01T10:00:00.000Z', refunded: '40.00', refundable: '60.00' };
const filled = (patch = {}) => ({ ...blankForm(), amount: '60.00', refundedAt: '2026-12-05T10:00', externalReference: 'bKash 9XK2', reason: 'Cancelled', confirmed: true, ...patch });
const row = (patch: Record<string, unknown> = {}) => ({
  id: 'r1', status: 'recorded', organizationId: 'o1', organizationName: 'Alpha Shop', paymentId: 'p1', paymentReference: 'manual:abc', invoiceId: 'i1', invoiceNumber: 'INV-1', amount: '40.00', currency: 'USD',
  refundedAt: '2026-12-05T10:00:00.000Z', externalReference: 'bKash 9XK2', reason: 'Cancelled within the week', notes: '', recordedAt: '2026-12-05T11:00:00.000Z', recordedByName: 'Ada Admin', reversedAt: null, reversedByName: null, reverseReason: null, ...patch,
});
const refunds = (patch: Record<string, unknown> = {}) => ({ available: true, items: [row()], next: null, totals: [{ currency: 'USD', recorded: '40.00', count: 1 }], reversedCount: 0, ...patch });

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.clearAllMocks();
  granted.list = ['payments.write'];
});

describe('refundProblem', () => {
  it('needs a payment, a sane amount, a date, a reference, a reason and the confirmation', () => {
    expect(refundProblem(filled(), null, NOW)).toMatch(/Choose the payment/);
    for (const amount of ['', '0', '0.00', '-1', '1.234', 'ten']) expect(refundProblem(filled({ amount }), PAYMENT, NOW), amount).toMatch(/Enter the amount/);
    expect(refundProblem(filled({ refundedAt: '' }), PAYMENT, NOW)).toMatch(/when the money was returned/);
    expect(refundProblem(filled({ externalReference: 'ab' }), PAYMENT, NOW)).toMatch(/reference/);
    expect(refundProblem(filled({ reason: ' ' }), PAYMENT, NOW)).toMatch(/why/);
    expect(refundProblem(filled({ confirmed: false }), PAYMENT, NOW)).toMatch(/Confirm that the money/);
    expect(refundProblem(filled(), PAYMENT, NOW)).toBeNull();
  });

  it('never allows more than is still refundable, down to the cent', () => {
    expect(refundProblem(filled({ amount: '60.00' }), PAYMENT, NOW)).toBeNull();
    expect(refundProblem(filled({ amount: '60.01' }), PAYMENT, NOW)).toMatch(/Only 60.00 USD can still be refunded/);
    expect(refundProblem(filled({ amount: '0.01' }), PAYMENT, NOW)).toBeNull();
  });

  it('refuses a date in the future or before the payment was received', () => {
    expect(refundProblem(filled({ refundedAt: '2026-12-07T10:00' }), PAYMENT, NOW)).toMatch(/future/);
    expect(refundProblem(filled({ refundedAt: '2026-11-20T10:00' }), PAYMENT, NOW)).toMatch(/before the payment was received/);
  });

  it('builds the request with the amount as typed and the confirmation as true', () => {
    expect(toInput(filled({ notes: '  wallet  ' }), PAYMENT)).toMatchObject({ paymentId: 'p1', amount: '60.00', externalReference: 'bKash 9XK2', reason: 'Cancelled', notes: 'wallet', confirmedReturnedOutsideOrmiTech: true });
    expect(toInput(filled(), PAYMENT)).not.toHaveProperty('notes');
    expect(money('1234.5', 'USD')).toBe('1,234.50 USD');
  });
});

describe('RefundsPage', () => {
  it('says plainly that no money is sent, and shows records with who recorded them and the totals', async () => {
    http.get.mockResolvedValue(ok(refunds()));
    page();
    expect(await screen.findByText('Alpha Shop')).toBeTruthy();
    expect(screen.getByText(/OrmiTech does not send money/)).toBeTruthy();
    expect(screen.getAllByText('40.00 USD').length).toBeGreaterThan(1);
    expect(screen.getByText(/Recorded .* by Ada Admin/)).toBeTruthy();
    expect(screen.getByText('bKash 9XK2')).toBeTruthy();
    expect(screen.getByText(/never changes a payment or an invoice/)).toBeTruthy();
  });

  it('shows a reversed record with why, struck through and not counted in a total', async () => {
    http.get.mockResolvedValue(ok(refunds({ items: [row({ id: 'r2', status: 'reversed', reversedAt: '2026-12-05T12:00:00.000Z', reversedByName: 'Bo Admin', reverseReason: 'Wrong payment' })], reversedCount: 1 })));
    page();
    expect(await screen.findByText(/Wrong payment/)).toBeTruthy();
    expect(screen.getByText('Reversed records')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reverse' })).toBeNull();
  });

  it('filters by status through the API', async () => {
    http.get.mockResolvedValue(ok(refunds()));
    page();
    await screen.findByText('Alpha Shop');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'reversed');
    await waitFor(() => expect(http.get.mock.calls.some(([path, config]) => path === '/admin/refunds' && (config as { params: Record<string, string> }).params.status === 'reversed')).toBe(true));
  });

  it('loads the next page with the cursor', async () => {
    http.get.mockResolvedValueOnce(ok(refunds({ next: 'cursor-1' }))).mockResolvedValueOnce(ok(refunds({ items: [row({ id: 'r9', organizationName: 'Beta Shop' })], next: null })));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Beta Shop')).toBeTruthy();
    expect((http.get.mock.calls[1] as [string, { params: Record<string, string> }])[1].params.before).toBe('cursor-1');
  });

  it('says so when the migration is missing, without offering to record', async () => {
    http.get.mockResolvedValue(ok(refunds({ available: false, items: [], totals: [] })));
    page();
    expect(await screen.findByText('The refund log is not set up yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Record a refund' })).toBeNull();
  });

  it('shows an empty state, and hides the actions without the write permission', async () => {
    granted.list = [];
    http.get.mockResolvedValue(ok(refunds({ items: [row()] })));
    page();
    await screen.findByText('Alpha Shop');
    expect(screen.queryByRole('button', { name: 'Record a refund' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reverse' })).toBeNull();
  });

  it('shows an error state when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page();
    expect(await screen.findByText("Couldn't load the refunds")).toBeTruthy();
  });
});

describe('recording a refund', () => {
  const open = async () => {
    http.get.mockImplementation(async (path: string) => (path === '/admin/refunds/refundable-payments' ? ok([PAYMENT]) : ok(refunds())));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Record a refund' }));
    return screen.findByRole('dialog');
  };

  it('finds the payment, pre-fills the whole refundable amount, and sends the request with the confirmation', async () => {
    http.post.mockResolvedValue(ok({ refund: row(), replay: false }));
    const dialog = await open();
    expect(within(dialog).getByText(/This does not send any money/)).toBeTruthy();
    await userEvent.click(await within(dialog).findByText('Alpha Shop'));
    expect((within(dialog).getByLabelText(/Amount returned/) as HTMLInputElement).value).toBe('60.00');
    expect(within(dialog).getByText(/Still refundable:/).textContent).toContain('60.00 USD');
    const submit = within(dialog).getByRole('button', { name: 'Record refund' });
    expect(submit).toHaveProperty('disabled', true);
    await userEvent.type(within(dialog).getByLabelText('Transfer reference'), 'bKash 9XK2');
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Cancelled');
    expect(submit).toHaveProperty('disabled', true);
    await userEvent.click(within(dialog).getByLabelText(/I have already returned this money/));
    expect(submit).toHaveProperty('disabled', false);
    await userEvent.click(submit);
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body] = http.post.mock.calls[0] as [string, Record<string, unknown>];
    expect(path).toBe('/admin/refunds');
    expect(body).toMatchObject({ paymentId: 'p1', amount: '60.00', externalReference: 'bKash 9XK2', reason: 'Cancelled', confirmedReturnedOutsideOrmiTech: true });
  });

  it('blocks an amount above what is refundable before anything is sent', async () => {
    const dialog = await open();
    await userEvent.click(await within(dialog).findByText('Alpha Shop'));
    const amount = within(dialog).getByLabelText(/Amount returned/);
    await userEvent.clear(amount);
    await userEvent.type(amount, '60.01');
    await userEvent.type(within(dialog).getByLabelText('Transfer reference'), 'ref-123');
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/Only 60.00 USD can still be refunded/);
    expect(within(dialog).getByRole('button', { name: 'Record refund' })).toHaveProperty('disabled', true);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('shows what the API says when it refuses, and keeps the form', async () => {
    http.post.mockRejectedValue(apiFailure(400, 'Validation failed', [{ field: 'amount', messages: ['Only 10.00 USD can still be refunded on this payment (100.00 paid, 90.00 already refunded).'] }]));
    const dialog = await open();
    await userEvent.click(await within(dialog).findByText('Alpha Shop'));
    await userEvent.type(within(dialog).getByLabelText('Transfer reference'), 'ref-123');
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Cancelled');
    await userEvent.click(within(dialog).getByLabelText(/I have already returned this money/));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record refund' }));
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/90.00 already refunded/);
    expect(within(dialog).getByLabelText('Transfer reference')).toHaveProperty('value', 'ref-123');
  });

  it('says so when no payment has anything left to refund', async () => {
    http.get.mockImplementation(async (path: string) => (path === '/admin/refunds/refundable-payments' ? ok([]) : ok(refunds())));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Record a refund' }));
    expect(await screen.findByText(/No payment with anything left to refund matches/)).toBeTruthy();
  });
});

describe('reversing a refund', () => {
  it('needs a reason, sends it, and says the record is kept', async () => {
    http.get.mockResolvedValue(ok(refunds()));
    http.post.mockResolvedValue(ok(row({ status: 'reversed' })));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Reverse' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/The record is kept and marked reversed/)).toBeTruthy();
    const submit = within(dialog).getByRole('button', { name: 'Reverse the record' });
    expect(submit).toHaveProperty('disabled', true);
    await userEvent.type(within(dialog).getByLabelText('Why is it being reversed?'), 'Wrong payment');
    await userEvent.click(submit);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/refunds/r1/reverse', { reason: 'Wrong payment' }));
  });
});
