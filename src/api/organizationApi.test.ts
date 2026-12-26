import { afterEach, describe, expect, it, vi } from 'vitest';
import { axiosClient } from './axiosClient';
import { organizationApi } from './organizationApi';

const row = {
  id: 'o1', name: 'Busy Shop', slug: 'busy-shop', email: null, phone: null, status: 'active', plan: 'starter',
  memberCount: 1, aiEnabled: true, handoverEnabled: true, createdAt: '2026-12-01T00:00:00.000Z',
};
const answer = (items: unknown[]) =>
  vi.spyOn(axiosClient, 'get').mockResolvedValue({
    data: { success: true, data: { items, meta: { page: 1, limit: 20, total: items.length, totalPages: 1 } } },
  });

describe('organizationApi.list', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the messages used that the API sends', async () => {
    answer([{ ...row, usageSummary: { monthlyMessagesUsed: 1758 } }]);
    expect((await organizationApi.list({})).items[0]!.usageSummary).toEqual({ monthlyMessagesUsed: 1758 });
  });

  it('sends the plan key and the sort the API knows', async () => {
    const get = answer([]);
    await organizationApi.list({ planId: 'starter', sort: 'userCount', direction: 'asc' });
    expect(get.mock.calls[0]![1]!.params).toMatchObject({ plan: 'starter', sort: 'memberCount', order: 'asc' });
    await organizationApi.list({ planId: 'all', status: 'TRIAL', sort: 'name' });
    expect(get.mock.calls[1]![1]!.params).toMatchObject({ plan: undefined, status: 'trial', sort: 'name', order: 'desc' });
    await organizationApi.list({ channel: 'gmail' });
    expect(get.mock.calls[2]![1]!.params).toMatchObject({ channel: 'gmail' });
    await organizationApi.list({ channel: 'all' });
    expect(get.mock.calls[3]![1]!.params).toMatchObject({ channel: undefined });
    await organizationApi.list({});
    expect(get.mock.calls[4]![1]!.params).toMatchObject({ sort: 'createdAt', order: 'desc' });
  });

  it('still reads an answer without it', async () => {
    answer([row]);
    expect((await organizationApi.list({})).items[0]).toMatchObject({ id: 'o1', userCount: 1 });
  });
});

describe('organizationApi.get', () => {
  afterEach(() => vi.restoreAllMocks());
  const detail = (more = {}) =>
    vi.spyOn(axiosClient, 'get').mockImplementation(async (url) => {
      if (String(url).endsWith('/ai')) throw new Error('no AI settings');
      return { data: { success: true, data: { ...row, members: [], ...more } } };
    });

  it('keeps the overrides the API sends, so the next change does not withdraw them', async () => {
    const overrides = { features: { api_access: false }, channels: {}, limits: { service_resources: { kind: 'limited', value: 0 } } };
    detail({ overrides });
    expect((await organizationApi.get('o1')).overrides).toEqual(overrides);
  });

  it('still reads an older API that sends none', async () => {
    detail();
    expect((await organizationApi.get('o1')).overrides).toEqual({ features: {}, channels: {}, limits: {} });
  });
});
