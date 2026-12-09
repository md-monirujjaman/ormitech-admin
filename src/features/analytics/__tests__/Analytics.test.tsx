import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { formatMoney, presetRange, revenueSeries } from '../format';
import AnalyticsPage from '../pages/AnalyticsPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('recharts', async () => {
  const React = await import('react');
  const passthrough = ({ children }: { children?: React.ReactNode }) => React.createElement('div', null, children);
  return { ResponsiveContainer: passthrough, AreaChart: passthrough, BarChart: passthrough, Area: () => null, Bar: () => null, CartesianGrid: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null };
});
const http = axiosClient as unknown as Record<'get', Mock>;

const days = ['2026-12-01', '2026-12-02'];
const series = (n: number) => days.map((day) => ({ day, count: n }));
const report = (patch: Record<string, unknown> = {}) => ({
  range: { from: '2026-12-01', to: '2026-12-02', days: 2 },
  totals: { organizations: 10, users: 25, conversations: 400, leads: 30, orders: 12 },
  added: { organizations: 2, users: 5, conversations: 80, leads: 6, orders: 3 },
  series: { organizations: series(1), users: series(2), conversations: series(40), leads: series(3), orders: series(1) },
  orders: [{ currency: 'BDT', count: 3, total: '4500.00' }],
  subscriptions: { newInRange: 2, byStatus: [{ status: 'active', count: 7 }, { status: 'past_due', count: 1 }] },
  revenue: { byCurrency: [{ currency: 'USD', payments: 2, collected: '120.00', refunded: '20.00' }], byDay: [{ day: '2026-12-01', currency: 'USD', net: '100.00' }] },
  ai: { requests: 900, tokens: 123456, workspaces: 4, byDay: days.map((day) => ({ day, requests: 450, tokens: 60000 })), byModel: [{ provider: 'openrouter', model: 'gpt-x', requests: 900, tokens: 123456 }] },
  ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('format helpers', () => {
  it('keeps money per currency and makes a gap-free revenue series', () => {
    expect(formatMoney('1234.5', 'USD')).toBe('1,234.50 USD');
    expect(revenueSeries(days, [{ day: '2026-12-02', currency: 'USD', net: '5' }, { day: '2026-12-01', currency: 'BDT', net: '9' }], 'USD')).toEqual([{ day: '2026-12-01', net: 0 }, { day: '2026-12-02', net: 5 }]);
  });
  it('makes a preset range ending today', () => {
    expect(presetRange(7, new Date('2026-12-09T10:00:00Z'))).toEqual({ from: '2026-12-03', to: '2026-12-09' });
  });
});

describe('AnalyticsPage', () => {
  it('shows the figures, money per currency and AI usage', async () => {
    http.get.mockResolvedValue(ok(report()));
    renderWithClient(<MemoryRouter><AnalyticsPage /></MemoryRouter>);
    expect(await screen.findByText('Workspaces (added in range)')).toBeTruthy();
    expect(screen.getByText('400 in total')).toBeTruthy();
    expect(screen.getAllByText('120.00 USD').length).toBeGreaterThan(0);
    expect(screen.getByText(/3 orders worth 4,500.00 BDT/)).toBeTruthy();
    expect(screen.getByText('openrouter / gpt-x')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/analytics', { params: expect.objectContaining({ from: expect.any(String), to: expect.any(String) }) });
  });

  it('says so when no payment was collected', async () => {
    http.get.mockResolvedValue(ok(report({ revenue: { byCurrency: [], byDay: [] }, orders: [] })));
    renderWithClient(<MemoryRouter><AnalyticsPage /></MemoryRouter>);
    expect(await screen.findByText('No payment was collected in this range.')).toBeTruthy();
    expect(screen.getByText('No orders in this range.')).toBeTruthy();
  });

  it('shows an error with retry when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    renderWithClient(<MemoryRouter><AnalyticsPage /></MemoryRouter>);
    const title = await screen.findByText(/load analytics/);
    expect(title.textContent).toBe("Couldn't load analytics");
  });
});
