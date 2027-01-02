import type { AddonRequest, CatalogItem, UserSubscription } from '../types';

export const USER = '018f0000-0000-7000-8000-0000000000a1';

export const subscription = (overrides: Partial<UserSubscription> = {}): UserSubscription => ({
  user: { id: USER, name: 'Fixture Owner', email: 'owner@example.test' },
  plan: { slug: 'free', name: 'Free' },
  plans: [
    { slug: 'growth', name: 'Growth', features: ['website_chat', 'ai_bot', 'lead_generation'], limits: { products: { kind: 'limited', value: 100 } } },
    { slug: 'free', name: 'Free', features: ['website_chat', 'ai_bot'], limits: { products: { kind: 'limited', value: 5 }, storage_bytes: { kind: 'limited', value: 1073741824 }, social_channels: { kind: 'disabled', value: null }, website_channels: { kind: 'unlimited', value: null } } },
  ],
  addons: [{ key: 'extra-products', name: 'Extra products', kind: 'limit', quantity: 2, includedInPlan: false, reason: 'Asked by email', createdAt: '2026-11-20T09:00:00.000Z' }],
  catalog: [
    { key: 'leads', name: 'Lead generation', kind: 'feature', targetKey: 'lead_generation', unitAmount: null, priceUsd: '5.00', enabled: true, includedInPlan: false },
    { key: 'extra-products', name: 'Extra products', kind: 'limit', targetKey: 'products', unitAmount: 10, priceUsd: '2.00', enabled: true, includedInPlan: false },
    { key: 'ai', name: 'AI agent', kind: 'feature', targetKey: 'ai_bot', unitAmount: null, priceUsd: null, enabled: true, includedInPlan: true },
    { key: 'old', name: 'Old thing', kind: 'feature', targetKey: 'analytics', unitAmount: null, priceUsd: null, enabled: false, includedInPlan: false },
  ],
  workspaces: [{ id: 'w1', name: 'Alpha Gym' }, { id: 'w2', name: 'Beta Shop' }],
  ...overrides,
});

export const catalogItems: CatalogItem[] = [
  { key: 'leads', kind: 'feature', targetKey: 'lead_generation', name: 'Lead generation', description: 'Capture leads', unitAmount: null, priceUsd: '5.00', priceBdt: '500.00', durationDays: 30, maxQuantity: 1, enabled: true, sort: 0, accounts: 0 },
  { key: 'extra-products', kind: 'limit', targetKey: 'products', name: 'Extra products', description: '', unitAmount: 10, priceUsd: null, priceBdt: null, durationDays: 30, maxQuantity: 100, enabled: false, sort: 1, accounts: 3 },
];

export const openRequest: AddonRequest = {
  id: 'r1',
  userId: USER,
  userName: 'Fixture Owner',
  userEmail: 'owner@example.test',
  organizationId: 'w1',
  organizationName: 'Alpha Gym',
  addonKey: 'extra-products',
  addonName: 'Extra products',
  note: 'We sell a lot',
  status: 'open',
  createdAt: '2026-11-21T10:30:00.000Z',
  handledAt: null,
};
