import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import AddonCatalogPage from '../pages/AddonCatalogPage';
import AddonRequestsPage from '../pages/AddonRequestsPage';
import { catalogItems, openRequest, USER } from './fixtures';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => true }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

const page = (ui: React.ReactElement) => renderWithClient(<MemoryRouter>{ui}</MemoryRouter>);

describe('AddonCatalogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.get.mockImplementation(async (path: string) => {
      if (path === '/admin/addon-catalog') return ok({ items: catalogItems });
      throw new Error(`unexpected GET ${path}`);
    });
  });

  it('lists add-ons with what they give, price and accounts', async () => {
    page(<AddonCatalogPage />);
    expect((await screen.findAllByText('Lead generation')).length).toBeGreaterThan(0);
    expect(screen.getByText('+10 Products per unit')).toBeTruthy();
    expect(screen.getByText('৳500')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('says where add-ons are created and given', async () => {
    page(<AddonCatalogPage />);
    expect(await screen.findByText(/You can also give one by hand: open a user/)).toBeTruthy();
  });

  it('adds a feature add-on', async () => {
    http.put.mockResolvedValue(ok(catalogItems[0]));
    page(<AddonCatalogPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'New add-on' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Order management');
    await userEvent.selectOptions(within(dialog).getByLabelText('Feature'), 'order_management');
    await userEvent.type(within(dialog).getByLabelText(/Price in USD/), '7.5');
    await userEvent.type(within(dialog).getByLabelText('Price in BDT'), '700');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save add-on' }));
    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/admin/addon-catalog/order-management', { kind: 'feature', targetKey: 'order_management', name: 'Order management', description: '', enabled: true, priceUsd: '7.5', priceBdt: '700', durationDays: 30, maxQuantity: 1 }),
    );
  });

  it('asks for what one unit gives on a limit add-on', async () => {
    page(<AddonCatalogPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'New add-on' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'More websites');
    await userEvent.selectOptions(within(dialog).getByLabelText('Type'), 'limit');
    await userEvent.selectOptions(within(dialog).getByLabelText('Limit'), 'website_channels');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save add-on' }));
    expect(await within(dialog).findByText(/What one unit gives must be a whole number/)).toBeTruthy();
    expect(http.put).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByLabelText(/What one unit gives/), '2');
    http.put.mockResolvedValue(ok(catalogItems[1]));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save add-on' }));
    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/admin/addon-catalog/more-websites', { kind: 'limit', targetKey: 'website_channels', name: 'More websites', description: '', enabled: true, unitAmount: 2, priceUsd: null, priceBdt: null, durationDays: 30, maxQuantity: 1 }),
    );
  });

  it('renames an add-on, locking what it gives while accounts have it', async () => {
    http.put.mockResolvedValue(ok(catalogItems[1]));
    page(<AddonCatalogPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Extra products' }));
    const dialog = await screen.findByRole('dialog');
    expect((within(dialog).getByLabelText('Limit') as HTMLSelectElement).disabled).toBe(true);
    expect((within(dialog).getByLabelText(/What one unit gives/) as HTMLInputElement).disabled).toBe(false);
    await userEvent.clear(within(dialog).getByLabelText('Name'));
    await userEvent.type(within(dialog).getByLabelText('Name'), 'More products');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save add-on' }));
    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/admin/addon-catalog/extra-products', expect.objectContaining({ name: 'More products', kind: 'limit', targetKey: 'products', unitAmount: 10, enabled: false })),
    );
  });

  it('enables and disables in one click', async () => {
    http.put.mockResolvedValue(ok(catalogItems[0]));
    page(<AddonCatalogPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Disable Lead generation' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/addon-catalog/leads', expect.objectContaining({ enabled: false, kind: 'feature', targetKey: 'lead_generation' })));
  });

  it('removes only after confirming, and shows the API’s refusal', async () => {
    http.delete.mockRejectedValue(apiFailure(409, 'An account still has this add-on'));
    page(<AddonCatalogPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Extra products' }));
    expect(http.delete).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('An account still has this add-on')).toBeTruthy();
  });
});

describe('AddonRequestsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.get.mockImplementation(async (path: string) => {
      if (path === '/admin/addon-requests') return ok({ items: [openRequest] });
      if (path === '/admin/addon-catalog') return ok({ items: catalogItems });
      throw new Error(`unexpected GET ${path}`);
    });
  });

  it('lists open requests, asking the API for the open ones', async () => {
    page(<AddonRequestsPage />);
    expect(await screen.findByText('We sell a lot')).toBeTruthy();
    expect(screen.getByText('from Alpha Gym')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/addon-requests', { params: { status: 'open' } });
  });

  it('grant opens the add-on grant, then sends it for the request’s user', async () => {
    http.put.mockResolvedValue(ok({}));
    page(<AddonRequestsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Grant Extra products to Fixture Owner/ }));
    const dialog = await screen.findByRole('dialog');
    expect((within(dialog).getByLabelText(/Why/) as HTMLInputElement).value).toBe('Requested by the customer');
    await userEvent.clear(within(dialog).getByLabelText('How many units'));
    await userEvent.type(within(dialog).getByLabelText('How many units'), '2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add add-on' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/addons/extra-products`, { quantity: 2, reason: 'Requested by the customer' }));
    expect(await screen.findByText(/was granted to Fixture Owner/)).toBeTruthy();
  });

  it('dismiss closes the request only after confirming', async () => {
    http.put.mockResolvedValue(ok({ id: 'r1', status: 'dismissed', handledAt: '2026-11-22T00:00:00.000Z' }));
    page(<AddonRequestsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Dismiss Extra products/ }));
    expect(http.put).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/addon-requests/r1', { status: 'dismissed' }));
  });

  it('shows an empty inbox in plain words', async () => {
    http.get.mockImplementation(async () => ok({ items: [] }));
    page(<AddonRequestsPage />);
    expect(await screen.findByText('Nobody is waiting for an add-on.')).toBeTruthy();
  });
});
