import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { NewInvoiceDialog } from '@/features/billing-ops/components/InvoiceOps';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { percentToRate, ratePercent } from '../format';
import { toDefaults } from '../hooks';
import TaxCurrencyPage from '../pages/TaxCurrencyPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const granted = vi.hoisted(() => ({ list: ['settings.read', 'settings.write'] as string[] }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: (permission?: string) => !permission || granted.list.includes(permission) }) }));
const http = axiosClient as unknown as Record<'get' | 'put' | 'post', Mock>;
const page = () =>
  renderWithClient(
    <MemoryRouter>
      <TaxCurrencyPage />
    </MemoryRouter>,
  );

const setting = (key: string, value: string, isCustom = false) => ({ key, group: 'billing', type: 'string', label: key, description: '', value, default: value, isCustom, updatedAt: null, updatedByAdminId: null });
const SETTINGS = [setting('billing.default_currency', 'BDT'), setting('billing.default_tax_rate', '0'), setting('billing.tax_label', 'Tax')];
const overview = (patch: Record<string, unknown> = {}) => ({
  currencies: [
    { code: 'BDT', name: 'Bangladeshi Taka', minorUnits: 2, enabled: true, plans: 3, invoices: 5, payments: 4 },
    { code: 'USD', name: 'US Dollar', minorUnits: 2, enabled: true, plans: 0, invoices: 1, payments: 0 },
  ],
  unlisted: [],
  taxRatesInUse: [{ rate: '0.0500', invoices: 4, issued: 3, lastIssuedAt: '2026-12-01T10:00:00.000Z' }, { rate: '0.0000', invoices: 2, issued: 1, lastIssuedAt: null }],
  ...patch,
});
const route = (settings = SETTINGS, data = overview()) =>
  http.get.mockImplementation(async (path: string) => {
    if (path === '/admin/settings') return ok(settings);
    if (path === '/admin/tax-currency') return ok(data);
    throw new Error(`unexpected GET ${path}`);
  });

beforeEach(() => {
  vi.clearAllMocks();
  granted.list = ['settings.read', 'settings.write'];
});

describe('rate helpers', () => {
  it('turns a fraction into a percentage and back without noise', () => {
    expect(ratePercent('0.05')).toBe('5%');
    expect(ratePercent('0.075')).toBe('7.5%');
    expect(ratePercent('0')).toBe('0%');
    expect(percentToRate('5')).toBe('0.05');
    expect(percentToRate('7.5')).toBe('0.075');
    expect(percentToRate('7.5%')).toBe('0.075');
    expect(percentToRate('0')).toBe('0');
    expect(percentToRate('50')).toBe('0.5');
    for (const bad of ['51', '-1', 'abc', '', '5.555', '100']) expect(percentToRate(bad), bad).toBeNull();
  });

  it('reads the three settings into one defaults object, and nothing before they load', () => {
    expect(toDefaults(undefined)).toBeUndefined();
    expect(toDefaults(SETTINGS as never)).toEqual({ currency: 'BDT', taxRate: '0', taxLabel: 'Tax' });
  });
});

describe('TaxCurrencyPage', () => {
  it('shows the defaults and says what they do and do not do', async () => {
    route();
    page();
    expect(await screen.findByLabelText('Default currency')).toHaveProperty('value', 'BDT');
    expect(screen.getByLabelText('Default tax rate (%)')).toHaveProperty('value', '0');
    expect(screen.getByLabelText('Tax name')).toHaveProperty('value', 'Tax');
    expect(screen.getByText(/never changes an invoice that exists/)).toBeTruthy();
    expect(screen.getByText(/does not collect tax or take payment/)).toBeTruthy();
  });

  it('saves only what changed, sending the rate as a fraction', async () => {
    route();
    http.put.mockResolvedValue(ok(setting('billing.default_tax_rate', '0.075', true)));
    page();
    const tax = await screen.findByLabelText('Default tax rate (%)');
    await userEvent.clear(tax);
    await userEvent.type(tax, '7.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save defaults' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledTimes(1));
    expect(http.put).toHaveBeenCalledWith('/admin/settings/billing.default_tax_rate', { value: '0.075' });
  });

  it('blocks an impossible percentage before it is sent', async () => {
    route();
    page();
    const tax = await screen.findByLabelText('Default tax rate (%)');
    await userEvent.clear(tax);
    await userEvent.type(tax, '75');
    expect(screen.getByText(/percentage from 0 to 50/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save defaults' })).toHaveProperty('disabled', true);
  });

  it('shows the reason the API gives for a currency it refuses, next to that field', async () => {
    route();
    http.put.mockRejectedValue(apiFailure(400, 'Validation failed', [{ field: 'value', messages: ['JPY is not an enabled currency. Choose one from the list on this page.'] }]));
    page();
    const currency = await screen.findByLabelText('Default currency');
    await userEvent.clear(currency);
    await userEvent.type(currency, 'jpy');
    await userEvent.click(screen.getByRole('button', { name: 'Save defaults' }));
    expect(await screen.findByText(/JPY is not an enabled currency/)).toBeTruthy();
  });

  it('lists currencies with how much each is used, and tax rates with how many were issued', async () => {
    route();
    page();
    const rows = within(await screen.findByText('Bangladeshi Taka').then((cell) => cell.closest('table')!)).getAllByRole('row');
    expect(rows[1]!.textContent).toMatch(/BDT.*Bangladeshi Taka.*2.*3.*5.*4.*Enabled/);
    expect(screen.getByText('5%')).toBeTruthy();
    expect(screen.getByText('No tax')).toBeTruthy();
    expect(screen.getByText(/never restates one/)).toBeTruthy();
  });

  it('warns about a currency in use that is not in the list', async () => {
    route(SETTINGS, overview({ unlisted: [{ code: 'JPY', plans: 0, invoices: 2, payments: 1 }] }));
    page();
    expect((await screen.findByRole('alert')).textContent).toMatch(/JPY is used by plans, invoices or payments but not in this list.*2 invoices/);
  });

  it('is read-only without the write permission', async () => {
    granted.list = ['settings.read'];
    route();
    page();
    expect(await screen.findByLabelText('Default currency')).toHaveProperty('disabled', true);
    expect(screen.queryByRole('button', { name: 'Save defaults' })).toBeNull();
  });

  it('shows an error state when the defaults cannot be loaded', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page();
    expect(await screen.findByText("Couldn't load the billing defaults")).toBeTruthy();
  });
});

describe('NewInvoiceDialog pre-fill', () => {
  const dialog = (defaults?: { currency: string; taxRate: string }) => renderWithClient(<NewInvoiceDialog organizations={[{ id: 'o1', name: 'Northwind' }]} onClose={() => undefined} defaults={defaults} />);

  it('stays blank without defaults, exactly as before', async () => {
    dialog();
    expect(await screen.findByLabelText('Currency')).toHaveProperty('value', '');
    expect(screen.getByLabelText('Tax rate (optional)')).toHaveProperty('value', '');
  });

  it('fills the currency and a non-zero tax rate from the defaults, and leaves the tax empty when the default is none', async () => {
    const first = dialog({ currency: 'USD', taxRate: '0.05' });
    expect(await screen.findByLabelText('Currency')).toHaveProperty('value', 'USD');
    expect(screen.getByLabelText('Tax rate (optional)')).toHaveProperty('value', '0.05');
    first.unmount();
    dialog({ currency: 'USD', taxRate: '0' });
    expect(await screen.findByLabelText('Tax rate (optional)')).toHaveProperty('value', '');
  });

  it('does not overwrite what the person has already typed when the defaults arrive late', async () => {
    function Late() {
      const [defaults, setDefaults] = useState<{ currency: string; taxRate: string } | undefined>(undefined);
      return (
        <>
          <button onClick={() => setDefaults({ currency: 'USD', taxRate: '0.05' })}>defaults arrive</button>
          <NewInvoiceDialog organizations={[{ id: 'o1', name: 'Northwind' }]} onClose={() => undefined} defaults={defaults} />
        </>
      );
    }
    renderWithClient(<Late />);
    await userEvent.type(await screen.findByLabelText('Currency'), 'eur');
    // The dialog is modal, so the page behind it is not reachable by role or pointer; the defaults arriving is not a user action anyway.
    fireEvent.click(screen.getByText('defaults arrive'));
    expect(await screen.findByDisplayValue('0.05')).toBeTruthy();
    expect(screen.getByLabelText('Currency')).toHaveProperty('value', 'EUR');
  });
});
