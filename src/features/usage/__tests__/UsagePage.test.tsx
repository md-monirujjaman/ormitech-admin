import { screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { TooltipProvider } from '@/components/ui/tooltip';
import UsagePage from '../pages/UsagePage';

const limits = [
  { key: 'services', name: 'Services', description: '', unit: 'services', period: 'total' },
  { key: 'service_bookings', name: 'Service Bookings', description: '', unit: 'bookings', period: 'month' },
];
vi.mock('@/features/billing/hooks', () => ({
  usePlatformUsage: () => ({ data: [{ organizationId: 'o1', organizationName: 'Glow Salon', planId: 'free', usage: { periodStart: '', periodEnd: '', values: { services: 3, service_bookings: 9 } } }] }),
}));
vi.mock('@/features/catalog/hooks', () => ({ useCatalog: () => ({ catalog: { features: [], channels: [], limits }, isLoading: false }) }));
vi.mock('@/features/organizations/hooks', () => ({ useOrganizations: () => ({ data: { items: [] } }) }));
vi.mock('@/features/plans/hooks', () => ({
  usePlans: () => ({ data: [{ id: 'plan-uuid', slug: 'free', name: 'Free', features: {}, channels: {}, limits: { services: { kind: 'unlimited' }, service_bookings: { kind: 'limited', value: 10 } } }] }),
}));

it('finds the plan by the slug the API sends, and shows services and bookings against its limits', () => {
  renderWithClient(<TooltipProvider><UsagePage /></TooltipProvider>);
  const row = screen.getByRole('row', { name: /Glow Salon/ });
  expect(within(row).getByText('Free')).toBeTruthy();
  expect(within(row).getByText('3 / Unlimited')).toBeTruthy();
  expect(within(row).getByText('9 / 10')).toBeTruthy();
  expect(within(row).getByText('90% · 1 left')).toBeTruthy();
  expect(screen.getByText('1 quota at 90% or above')).toBeTruthy();
});
