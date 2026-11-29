import { describe, expect, it } from 'vitest';
import { resolveEntitlements } from '../entitlements';

const catalog = {
  features: [{ key: 'ai_bot', label: 'AI Bot', description: '', category: 'AI' }],
  channels: [{ key: 'facebook', label: 'Facebook Messenger', description: '' }],
  limits: [{ key: 'products', label: 'Products', description: '', unit: 'count' }],
} as never;
const none = { features: {}, channels: {}, limits: {} };

describe('a workspace whose plan has no row', () => {
  it('is shown as the API treats it: features and channels on, nothing locked out', () => {
    const resolved = resolveEntitlements(undefined, none, catalog);
    expect(resolved.features.ai_bot?.enabled).toBe(true);
    expect(resolved.channels.facebook?.enabled).toBe(true);
  });

  it('a plan that exists still switches off what it does not list', () => {
    const plan = { features: {}, channels: {}, limits: {} } as never;
    const resolved = resolveEntitlements(plan, none, catalog);
    expect(resolved.features.ai_bot?.enabled).toBe(false);
    expect(resolved.channels.facebook?.enabled).toBe(false);
  });

  it('a workspace override still wins', () => {
    const resolved = resolveEntitlements(undefined, { features: { ai_bot: false }, channels: {}, limits: {} }, catalog);
    expect(resolved.features.ai_bot?.enabled).toBe(false);
  });
});
