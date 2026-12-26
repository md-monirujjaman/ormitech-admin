import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { TooltipProvider } from '@/components/ui/tooltip';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import type { Catalog } from '@/features/catalog/hooks';
import { UsageTab } from '../components/tabs/UsageTab';
import { useOrganization, useUpdateOverrides } from '../hooks';
import type { EntitlementOverrides, LimitKey, LimitValue, ResolvedEntitlements } from '@/types/entitlements';

vi.mock('@/api/axiosClient', async (original) => ({ ...(await original<object>()), axiosClient: { get: vi.fn(), put: vi.fn() } }));
vi.mock('@/api/dataSource', async () => ({ dataSource: (await import('@/api/apiDataSource')).apiDataSource }));
const http = axiosClient as unknown as Record<'get' | 'put', Mock>;

const catalog = {
  features: [], channels: [],
  limits: [
    { key: 'service_resources', name: 'Booking Resources', description: '', unit: '', period: 'total' },
    { key: 'service_bookings', name: 'Service Bookings', description: '', unit: '', period: 'month' },
    { key: 'fraud_checks', name: 'Daily Fraud Checks', description: 'Numbers.', unit: 'checks', period: 'day' },
  ],
} as unknown as Catalog;

let stored: EntitlementOverrides;
const plan: LimitValue = { kind: 'unlimited' };

/** The Limits card as the organization page wires it, against a pretend API that replaces the whole set. */
function Page() {
  const { data } = useOrganization('o1');
  const save = useUpdateOverrides('o1');
  if (!data) return null;
  const set = (limits: EntitlementOverrides['limits']) => save.mutate({ overrides: { ...data.overrides, limits } });
  const limits = Object.fromEntries(
    catalog.limits.map(({ key }) => {
      const own = data.overrides.limits[key];
      return [key, { limit: own ?? plan, source: own ? 'override' : 'plan', planValue: plan }];
    }),
  );
  return (
    <TooltipProvider>
      <UsageTab
        usage={undefined}
        isLoading={false}
        resolved={{ features: {}, channels: {}, limits } as unknown as ResolvedEntitlements}
        catalog={catalog}
        canWrite
        isPending={save.isPending}
        onLimitChange={(key: LimitKey, value) => set({ ...data.overrides.limits, [key]: value })}
        onLimitReset={(key) => set(Object.fromEntries(Object.entries(data.overrides.limits).filter(([k]) => k !== key)))}
      />
    </TooltipProvider>
  );
}

const row = (name: string) => within(screen.getAllByText(name).at(-1)!.closest('.rounded-lg') as HTMLElement);
const choose = async (name: string, option: string) => {
  await userEvent.click(row(name).getByRole('combobox'));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  stored = { features: { api_access: false }, channels: {}, limits: { service_resources: { kind: 'limited', value: 0 } } };
  http.get.mockImplementation(async (url: string) => {
    if (url.endsWith('/ai')) throw new Error('none');
    return ok({ id: 'o1', name: 'Shop', slug: 'shop', email: null, phone: null, status: 'active', plan: 'starter', createdAt: '2026-12-01T00:00:00Z', members: [], overrides: stored });
  });
  http.put.mockImplementation(async (_url: string, body: EntitlementOverrides) => ok((stored = body)));
});

it('shows a limit that was set for the organization, and gives it back to the plan', async () => {
  renderWithClient(<Page />);
  await waitFor(() => expect(row('Booking Resources').getByText('Override')).toBeTruthy());
  expect(row('Booking Resources').getByLabelText<HTMLInputElement>('Limit amount').value).toBe('0');
  await userEvent.click(row('Booking Resources').getByRole('button', { name: 'Reset Booking Resources to plan default' }));
  await waitFor(() => expect(row('Booking Resources').queryByText('Override')).toBeNull());
  expect(stored).toEqual({ features: { api_access: false }, channels: {}, limits: {} });
});

it('saves a number only on Save, and keeps the limits set before', async () => {
  renderWithClient(<Page />);
  await waitFor(() => screen.getAllByText('Service Bookings'));
  await choose('Service Bookings', 'Limited');
  const amount = row('Service Bookings').getByLabelText('Limit amount');
  await userEvent.clear(amount);
  await userEvent.type(amount, '100');
  expect(http.put).not.toHaveBeenCalled();
  await userEvent.click(row('Service Bookings').getByRole('button', { name: 'Save the Service Bookings limit' }));
  await waitFor(() => expect(row('Service Bookings').getByText('Override')).toBeTruthy());
  expect(http.put).toHaveBeenCalledTimes(1);
  expect(stored).toEqual({ features: { api_access: false }, channels: {}, limits: { service_resources: { kind: 'limited', value: 0 }, service_bookings: { kind: 'limited', value: 100 } } });
  expect(row('Service Bookings').queryByRole('button', { name: /^Save/ })).toBeNull();
});

it('saves Unlimited at once, and nothing when a change is taken back', async () => {
  renderWithClient(<Page />);
  await waitFor(() => screen.getAllByText('Service Bookings'));
  await choose('Service Bookings', 'Limited');
  await choose('Service Bookings', 'Unlimited');
  expect(http.put).not.toHaveBeenCalled();
  await choose('Booking Resources', 'Unlimited');
  await waitFor(() => expect(stored.limits).toEqual({ service_resources: { kind: 'unlimited' } }));
});

it('keeps the number typed when the save is refused', async () => {
  http.put.mockRejectedValue(apiFailure(500, 'No'));
  renderWithClient(<Page />);
  await waitFor(() => screen.getAllByText('Booking Resources'));
  const amount = row('Booking Resources').getByLabelText<HTMLInputElement>('Limit amount');
  await userEvent.type(amount, '5{Enter}');
  await waitFor(() => expect(http.put).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(row('Booking Resources').getByLabelText<HTMLInputElement>('Limit amount').value).toBe('5'));
});

it('sets how many fraud checks this organization may do in a day', async () => {
  renderWithClient(<Page />);
  await waitFor(() => screen.getAllByText('Daily Fraud Checks'));
  expect(screen.getByText(/Numbers\. · per day/)).toBeTruthy();
  await choose('Daily Fraud Checks', 'Limited');
  const amount = row('Daily Fraud Checks').getByLabelText('Limit amount');
  await userEvent.clear(amount);
  await userEvent.type(amount, '20');
  await userEvent.click(row('Daily Fraud Checks').getByRole('button', { name: 'Save the Daily Fraud Checks limit' }));
  await waitFor(() => expect(stored.limits.fraud_checks).toEqual({ kind: 'limited', value: 20 }));
});
