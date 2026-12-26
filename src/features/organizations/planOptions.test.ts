import { describe, expect, it } from 'vitest';
import { planLegend } from '@/components/dashboard/planLegend';
import { planOptions } from './planOptions';

describe('planOptions', () => {
  it('offers every sold plan by its key, with the catalogue name, then any other plan', () => {
    const options = planOptions([{ slug: 'enterprise', name: 'Enterprise' }, { slug: 'free', name: 'FREE' }, { slug: 'partner', name: 'Partner' }]);
    expect(options).toEqual([
      { value: 'free', label: 'FREE' },
      { value: 'starter', label: 'Starter' },
      { value: 'growth', label: 'Growth' },
      { value: 'accelerate', label: 'Accelerate' },
      { value: 'enterprise', label: 'Enterprise' },
      { value: 'partner', label: 'Partner' },
    ]);
  });
});

describe('planLegend', () => {
  it('gives the count and the share', () => {
    const data = [{ plan: 'Starter', count: 23 }, { plan: 'Enterprise', count: 4 }, { plan: 'Free', count: 1 }];
    expect(data.map((entry) => planLegend(data, entry.plan))).toEqual(['Starter 23 (82%)', 'Enterprise 4 (14%)', 'Free 1 (4%)']);
  });
});
