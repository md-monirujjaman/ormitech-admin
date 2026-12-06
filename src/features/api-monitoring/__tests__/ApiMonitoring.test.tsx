import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { formatMs, formatPercentile, formatRate, sortRoutes, splitRoute } from '../format';
import ApiMonitoringPage from '../pages/ApiMonitoringPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('recharts', async () => {
  const React = await import('react');
  const passthrough = ({ children }: { children?: React.ReactNode }) => React.createElement('div', null, children);
  return { ResponsiveContainer: passthrough, BarChart: passthrough, Bar: () => null, CartesianGrid: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null, Legend: () => null };
});
const http = axiosClient as unknown as Record<'get', Mock>;
const page = () =>
  renderWithClient(
    <MemoryRouter>
      <ApiMonitoringPage />
    </MemoryRouter>,
  );

const summary = (patch: Record<string, unknown> = {}) => ({
  total: 1000,
  classes: { s2xx: 900, s3xx: 20, s4xx: 70, s5xx: 10, other: 0 },
  serverErrorRate: 0.01,
  clientErrorRate: 0.07,
  meanMs: 42,
  p50: { atMostMs: 25, overflow: false },
  p95: { atMostMs: 250, overflow: false },
  p99: { atMostMs: null, overflow: true },
  ...patch,
});
const route = (name: string, patch: Record<string, unknown> = {}) => ({ route: name, total: 100, classes: { s2xx: 90, s3xx: 0, s4xx: 8, s5xx: 2, other: 0 }, serverErrorRate: 0.02, clientErrorRate: 0.08, meanMs: 30, p50: { atMostMs: 25, overflow: false }, p95: { atMostMs: 100, overflow: false }, p99: { atMostMs: 500, overflow: false }, ...patch });
const overview = (patch: Record<string, unknown> = {}, reportPatch: Record<string, unknown> = {}) => ({
  collecting: true,
  health: { status: 'ok', checks: [{ name: 'postgres', status: 'up', responseTimeMs: 3 }] },
  process: { uptimeSeconds: 100 },
  report: {
    range: '24h', resolution: '5m', from: '2026-12-05T12:00:00.000Z', to: '2026-12-06T12:00:00.000Z', firstSampleAt: '2026-12-05T12:00:00.000Z',
    summary: summary(),
    statusCodes: [{ code: 200, count: 900 }, { code: 404, count: 70 }, { code: 500, count: 10 }],
    series: [{ at: '2026-12-06T11:55:00.000Z', total: 10, classes: { s2xx: 9, s3xx: 0, s4xx: 1, s5xx: 0, other: 0 }, serverErrorRate: 0, clientErrorRate: 0.1, p95: { atMostMs: 100, overflow: false } }],
    routes: [route('GET /api/v1/orders/:id'), route('POST /api/v1/leads', { total: 300, p95: { atMostMs: 2500, overflow: false } })],
    latencyBoundsMs: [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000], histogram: [], routesComplete: true,
    ...reportPatch,
  },
  ...patch,
});

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.clearAllMocks();
});

describe('format helpers', () => {
  it('shows a percentile as the edge of its bucket, and says so past the last edge', () => {
    expect(formatPercentile({ atMostMs: 250, overflow: false })).toBe('≤ 250 ms');
    expect(formatPercentile({ atMostMs: 2500, overflow: false })).toBe('≤ 2.5 s');
    expect(formatPercentile({ atMostMs: null, overflow: true })).toBe('over 5 s');
    expect(formatPercentile(null)).toBe('—');
    expect(formatMs(1000)).toBe('1 s');
  });

  it('formats rates without hiding a small nonzero one', () => {
    expect(formatRate(0)).toBe('0%');
    expect(formatRate(0.0004)).toBe('<0.1%');
    expect(formatRate(0.0123)).toBe('1.2%');
    expect(formatRate(0.25)).toBe('25%');
  });

  it('splits a route and sorts a copy by traffic, slowness or server errors', () => {
    expect(splitRoute('GET /api/v1/orders/:id')).toEqual({ method: 'GET', path: '/api/v1/orders/:id' });
    const rows = [route('a', { total: 5, p95: null }), route('b', { total: 50, p95: { atMostMs: null, overflow: true } }), route('c', { total: 20, classes: { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 9, other: 0 } })];
    expect(sortRoutes(rows, 'busiest').map((r) => r.route)).toEqual(['b', 'c', 'a']);
    expect(sortRoutes(rows, 'slowest').map((r) => r.route)).toEqual(['b', 'c', 'a']);
    expect(sortRoutes(rows, 'errors')[0]!.route).toBe('c');
    expect(rows.map((r) => r.route)).toEqual(['a', 'b', 'c']);
  });
});

describe('ApiMonitoringPage', () => {
  it('shows volume, error rates, latency percentiles as at-most figures, status codes and endpoints', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    expect(await screen.findByText('1,000')).toBeTruthy();
    expect(screen.getByText('1.0%')).toBeTruthy();
    expect(screen.getByText('7.0%')).toBeTruthy();
    expect(screen.getByText('42 ms')).toBeTruthy();
    expect(screen.getByText('≤ 25 ms')).toBeTruthy();
    expect(screen.getByText('over 5 s')).toBeTruthy();
    expect(screen.getByText('404')).toBeTruthy();
    expect(screen.getByText('/api/v1/orders/:id')).toBeTruthy();
    expect(screen.getByText(/percentile is the edge of the bucket/)).toBeTruthy();
    expect(screen.getByText('API healthy')).toBeTruthy();
  });

  it('asks for the range and filters to an endpoint when one is clicked', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await userEvent.click((await screen.findByText('/api/v1/leads')).closest('tr')!);
    await waitFor(() => expect(http.get.mock.calls.some(([, config]) => (config as { params: Record<string, string> }).params.route === 'POST /api/v1/leads')).toBe(true));
    await userEvent.selectOptions(screen.getByLabelText('Time range'), '7d');
    await waitFor(() => expect(http.get.mock.calls.some(([, config]) => (config as { params: Record<string, string> }).params.range === '7d')).toBe(true));
  });

  it('reorders the endpoints', async () => {
    http.get.mockResolvedValue(ok(overview({}, { routes: [route('GET /api/v1/orders/:id', { total: 100, classes: { s2xx: 80, s3xx: 0, s4xx: 11, s5xx: 9, other: 0 }, serverErrorRate: 0.09 }), route('POST /api/v1/leads', { total: 300 })] })));
    page();
    await screen.findByText('/api/v1/leads');
    const first = () => within(within(screen.getAllByRole('table')[1]!).getAllByRole('row')[1]!).getByText(/\/api\/v1\//).textContent;
    expect(first()).toContain('/api/v1/leads');
    await userEvent.selectOptions(screen.getByLabelText('Sort endpoints'), 'errors');
    expect(first()).toContain('/api/v1/orders/:id');
  });

  it('says plainly that nothing is counted without Redis, and invents nothing', async () => {
    http.get.mockResolvedValue(ok({ collecting: false, report: null, health: null, process: { uptimeSeconds: 1 } }));
    page();
    expect(await screen.findByText('Requests are not being counted')).toBeTruthy();
    expect(screen.queryByText('Requests')).toBeNull();
  });

  it('says so when counting started part-way through the range', async () => {
    http.get.mockResolvedValue(ok(overview({}, { firstSampleAt: '2026-12-06T09:00:00.000Z' })));
    page();
    expect(await screen.findByText(/Counting started/)).toBeTruthy();
    expect(screen.getByText(/different from no traffic/)).toBeTruthy();
  });

  it('shows an empty state when the range has no requests', async () => {
    http.get.mockResolvedValue(ok(overview({}, { summary: summary({ total: 0, meanMs: null, p50: null, p95: null, p99: null }), firstSampleAt: null, routes: [] })));
    page();
    expect(await screen.findByText('No requests counted in this range')).toBeTruthy();
  });

  it('warns when the health check is degraded', async () => {
    http.get.mockResolvedValue(ok(overview({ health: { status: 'degraded', checks: [{ name: 'redis', status: 'down', responseTimeMs: null }] } })));
    page();
    expect((await screen.findByRole('alert')).textContent).toMatch(/redis/);
    expect(screen.getByText('API degraded')).toBeTruthy();
  });

  it('shows an error state when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page();
    expect(await screen.findByText("Couldn't load API monitoring")).toBeTruthy();
  });
});
