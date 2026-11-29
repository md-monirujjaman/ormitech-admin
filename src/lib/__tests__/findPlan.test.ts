import { describe, expect, it } from 'vitest';
import { findPlan } from '../entitlements';
import type { Plan } from '@/types/plan';

const plans = [
  { id: '11111111-1111-1111-1111-111111111111', slug: 'starter', name: 'Starter' },
  { id: '22222222-2222-2222-2222-222222222222', slug: 'enterprise', name: 'Enterprise' },
] as Plan[];

describe('findPlan', () => {
  it('finds a plan by id', () => {
    expect(findPlan(plans, '22222222-2222-2222-2222-222222222222')?.name).toBe('Enterprise');
  });
  it('finds a plan by the slug an organization stores', () => {
    expect(findPlan(plans, 'starter')?.name).toBe('Starter');
  });
  it('returns undefined for an unknown or empty reference', () => {
    expect(findPlan(plans, 'free')).toBeUndefined();
    expect(findPlan(plans, undefined)).toBeUndefined();
  });
});
