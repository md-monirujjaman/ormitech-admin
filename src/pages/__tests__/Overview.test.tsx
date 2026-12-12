import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import type { DashboardOverview } from '@/api/dashboardApi';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import Overview from '@/pages/Overview';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn() }, setAccessToken: vi.fn(), setUnauthorizedHandler: vi.fn(), setRefreshHandlers: vi.fn() }));
// jsdom has no ResizeObserver, which Recharts' ResponsiveContainer needs.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
const http = axiosClient as unknown as Record<'get', Mock>;

const overview = (overrides: Partial<DashboardOverview> = {}): DashboardOverview => ({
  range: '30d',
  // 25 organizations, 2 new this period and 10 new the period before: additions fell 80% but the total grew 8.7%.
  totalOrganizations: { value: 25, added: 2, previousAdded: 10, change: -80, totalGrowth: 8.7 },
  activeOrganizations: { value: 21, added: null, previousAdded: null, change: null, totalGrowth: null },
  totalUsers: { value: 23, added: 1, previousAdded: 2, change: -50, totalGrowth: -3.4 },
  totalConversations: { value: 90, added: 0, previousAdded: 0, change: null, totalGrowth: 0 },
  totalCustomers: { value: 93, added: null, previousAdded: null, change: null, totalGrowth: null },
  organizationsGrowth: [{ month: '2026-10', added: 2, total: 23 }, { month: '2026-11', added: 2, total: 25 }],
  messagesByDay: [{ day: '2026-11-29', total: 10, ai: 4 }, { day: '2026-11-30', total: 6, ai: 3 }],
  planDistribution: [{ plan: 'pro', count: 20 }, { plan: 'free', count: 5 }],
  ...overrides,
});

const renderOverview = () => renderWithClient(<MemoryRouter><Overview /></MemoryRouter>);

describe('Platform overview', () => {
  it('asks the overview endpoint for the default 30 day range and shows the counts and trends it returns', async () => {
    http.get.mockResolvedValue(ok(overview()));
    renderOverview();

    expect(await screen.findByText('Total Organizations')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/dashboard/overview', { params: { range: '30d' } });
    expect(screen.getByText('25')).toBeTruthy();
    expect(screen.getByText('+8.7%')).toBeTruthy();
    expect(screen.getByText('-3.4%')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    // Two figures have no earlier period to compare with: no trend is drawn for them.
    expect(screen.getAllByText(/^[+-]?\d+(\.\d+)?%$/)).toHaveLength(3);
  });

  it('shows growth of the total, not the change in additions: 2 new against 10 new is not "-80%"', async () => {
    http.get.mockResolvedValue(ok(overview()));
    renderOverview();
    await screen.findByText('Total Organizations');

    expect(screen.queryByText('-80%')).toBeNull();
    expect(screen.getByText('+8.7%').getAttribute('title')).toBe('Growth of the total over the last 30 days');
    expect(screen.getByText('2 new in 30 days (10 in the previous 30)')).toBeTruthy();
    expect(screen.getByText(/The percentage is growth of the total over the last 30 days/)).toBeTruthy();
  });

  it('never shows undefined or NaN when the API sends no growth fields (an API from before this change) or nulls', async () => {
    // The old shape: only `value` and `change`. The new shape with nulls for a state figure. Neither may print "undefined%" or "NaN".
    const legacy = { value: 25, change: -80 } as unknown as DashboardOverview['totalOrganizations'];
    http.get.mockResolvedValue(
      ok(overview({ totalOrganizations: legacy, totalUsers: { value: 3, added: null, previousAdded: null, change: null, totalGrowth: null }, totalConversations: { value: 9, added: Number.NaN, previousAdded: 1, change: null, totalGrowth: Number.NaN } })),
    );
    const { container } = renderOverview();
    await screen.findByText('Total Organizations');

    expect(container.textContent).not.toMatch(/undefined|NaN|Infinity/);
    expect(screen.getByText('25')).toBeTruthy();
    // No growth figure -> no percentage at all for these cards, and the old `change` (-80) is not shown as a trend.
    expect(screen.queryByText('-80%')).toBeNull();
  });

  it('asks again with the range the administrator picks', async () => {
    http.get.mockResolvedValue(ok(overview()));
    renderOverview();
    await screen.findByText('Total Organizations');

    await userEvent.click(screen.getByRole('combobox', { name: 'Date range' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Last 7 Days' }));

    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/admin/dashboard/overview', { params: { range: '7d' } }));
  });

  it('says so, instead of drawing an empty chart, when a range has no messages', async () => {
    http.get.mockResolvedValue(ok(overview({ messagesByDay: [{ day: '2026-11-30', total: 0, ai: 0 }] })));
    renderOverview();

    expect((await screen.findAllByText('Nothing in this range')).length).toBeGreaterThanOrEqual(2);
  });

  it('shows the API error and a retry when the overview cannot be loaded', async () => {
    http.get.mockRejectedValue(apiFailure(500, 'Boom'));
    renderOverview();

    expect(await screen.findByText("Couldn't load the platform overview")).toBeTruthy();
  });
});
