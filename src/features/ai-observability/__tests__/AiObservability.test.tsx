import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { amount, compact, logFilters, paramsFromState, rangeFor, stateFromParams, usageFilters } from '../filters';
import AiLogsPage from '../pages/AiLogsPage';
import UsageCostsPage from '../pages/UsageCostsPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('recharts', async () => {
  const React = await import('react');
  const passthrough = ({ children }: { children?: React.ReactNode }) => React.createElement('div', null, children);
  return { ResponsiveContainer: passthrough, BarChart: passthrough, Bar: () => null, CartesianGrid: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null, Legend: () => null };
});
const http = axiosClient as unknown as Record<'get', Mock>;

const ORG = '11111111-1111-4111-8111-111111111111';
const page = (ui: React.ReactElement, path = '/') =>
  renderWithClient(
    <MemoryRouter initialEntries={[path]}>
      {ui}
    </MemoryRouter>,
  );

const usage = (patch: Record<string, unknown> = {}) => ({
  range: { from: '2026-11-29T00:00:00.000Z', to: '2026-12-06T00:00:00.000Z' },
  costUnit: 'openrouter_credits',
  totals: { requests: 1200, promptTokens: 900_000, completionTokens: 300_000, totalTokens: 1_200_000, cachedPromptTokens: 0, pendingCostRequests: 3, failedAttempts: 7, costs: [{ unit: 'openrouter_credits', amount: '4.50000000000000' }], creditsCharged: '12.00000000', creditsShadow: '0.00000000' },
  byDay: [{ date: '2026-12-05', requests: 600, failed: 3, tokens: 600_000, cost: '2.25' }],
  byModel: [{ provider: 'openrouter', model: 'vendor/model-a', requests: 1000, tokens: 1_000_000, cost: '4', failed: 5 }],
  byOrganization: [{ organizationId: ORG, name: 'Alpha Shop', requests: 900, tokens: 800_000, cost: '3.5' }],
  byKind: [{ kind: 'reply', requests: 1100, tokens: 1_100_000, cost: '4.2' }],
  ...patch,
});

const row = (patch: Record<string, unknown> = {}) => ({
  id: 'r1', at: '2026-12-05T20:00:00.000Z', status: 'ok', organizationId: ORG, organizationName: 'Alpha Shop', kind: 'reply', provider: 'openrouter', model: 'vendor/model-a', modelRole: 'slot1', endpoint: 'primary',
  promptTokens: 100, completionTokens: 50, cost: '0.5', costUnit: 'openrouter_credits', costReason: null, durationMs: null, httpStatus: null, errorCode: null, errorType: null, failureOutcome: null, turnId: 't1', conversationId: 'c1', generationId: 'gen-abc', ...patch,
});

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.clearAllMocks();
});

describe('filters', () => {
  it('turns a range into whole-minute instants', () => {
    const range = rangeFor('24h', Date.parse('2026-12-06T12:00:45Z'));
    expect(range).toEqual({ from: '2026-12-05T12:00:00.000Z', to: '2026-12-06T12:00:00.000Z' });
  });

  it('keeps only values the API would accept from the address bar', () => {
    expect(stateFromParams(new URLSearchParams('range=30d&org=nope&kind=banana&status=failed&model=vendor/m'))).toEqual({ range: '30d', status: 'failed', model: 'vendor/m' });
    expect(stateFromParams(new URLSearchParams(`org=${ORG}&kind=reply`))).toEqual({ range: '7d', organizationId: ORG, kind: 'reply' });
    expect(stateFromParams(new URLSearchParams('range=forever'))).toEqual({ range: '7d' });
    expect(stateFromParams(new URLSearchParams("model=x' OR '1'='1"))).toEqual({ range: '7d' });
  });

  it('writes only what differs from the default back to the address', () => {
    expect(paramsFromState({ range: '7d' })).toEqual({});
    expect(paramsFromState({ range: '30d', organizationId: ORG, status: 'failed' })).toEqual({ range: '30d', org: ORG, status: 'failed' });
  });

  it('sends status to the log query and not the usage query', () => {
    const state = { range: '7d' as const, status: 'failed' as const };
    expect(usageFilters(state)).not.toHaveProperty('status');
    expect(logFilters(state)).toHaveProperty('status', 'failed');
  });

  it('formats counts and amounts', () => {
    expect(compact(1_200_000)).toBe('1.2M');
    expect(compact(25_000)).toBe('25K');
    expect(compact(1500)).toBe('1.5K');
    expect(compact(42)).toBe('42');
    expect(amount('4.50000000000000')).toBe('4.5');
    expect(amount('0.000123456')).toBe('0.000123');
    expect(amount('0')).toBe('0');
    expect(amount('250.4')).toBe('250');
    expect(amount(null)).toBe('—');
  });
});

describe('UsageCostsPage', () => {
  it('shows the totals, the provider cost with its unit, and where the credit figures live', async () => {
    http.get.mockResolvedValue(ok(usage()));
    page(<UsageCostsPage />);
    expect(await screen.findByText('1,200')).toBeTruthy();
    expect(screen.getByText('4.5')).toBeTruthy();
    expect(screen.getByText(/openrouter credits, not converted to a currency/)).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Credits' }).length).toBeGreaterThan(0);
    expect(screen.getByText('vendor/model-a')).toBeTruthy();
    expect(screen.getByText('Alpha Shop')).toBeTruthy();
    expect(screen.getAllByText('Customer replies').length).toBeGreaterThan(1);
  });

  it('asks the API with the range and no empty filters', async () => {
    http.get.mockResolvedValue(ok(usage()));
    page(<UsageCostsPage />, `/?org=${ORG}&kind=reply`);
    await screen.findByText('1,200');
    const [path, config] = http.get.mock.calls[0] as [string, { params: Record<string, string> }];
    expect(path).toBe('/admin/ai/usage-costs');
    expect(config.params).toMatchObject({ organizationId: ORG, kind: 'reply' });
    expect(config.params).toHaveProperty('from');
    expect(config.params).not.toHaveProperty('model');
    expect(config.params).not.toHaveProperty('status');
  });

  it('filters to a workspace when its name is clicked', async () => {
    http.get.mockResolvedValue(ok(usage()));
    page(<UsageCostsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Alpha Shop' }));
    await waitFor(() => expect(http.get.mock.calls.some(([, config]) => (config as { params: Record<string, string> }).params.organizationId === ORG)).toBe(true));
    expect(await screen.findByRole('button', { name: /Workspace: Alpha Shop/ })).toBeTruthy();
  });

  it('says plainly when nothing was recorded', async () => {
    http.get.mockResolvedValue(ok(usage({ totals: { ...usage().totals, requests: 0, failedAttempts: 0, costs: [] } })));
    page(<UsageCostsPage />);
    expect(await screen.findByText('No AI activity in this range')).toBeTruthy();
  });

  it('shows an error state when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page(<UsageCostsPage />);
    expect(await screen.findByText("Couldn't load AI usage")).toBeTruthy();
  });
});

describe('AiLogsPage', () => {
  it('lists requests with status, cost and tokens, and failures with a dash for what they do not have', async () => {
    http.get.mockResolvedValue(ok({ range: usage().range, next: null, items: [row({ id: 'f1', status: 'failed', promptTokens: null, completionTokens: null, cost: null, costUnit: null, durationMs: 1200, httpStatus: 429, errorCode: 'rate_limited', errorType: 'rate_limit', failureOutcome: 'http_error' }), row()] }));
    page(<AiLogsPage />);
    expect(await screen.findByText('Failed')).toBeTruthy();
    expect(screen.getByText('Answered')).toBeTruthy();
    expect(screen.getByText('1.2 s')).toBeTruthy();
    expect(screen.getByText('0.5')).toBeTruthy();
  });

  it('opens a row to show the codes and ids, a link to the conversation, and the no-message-text promise', async () => {
    http.get.mockResolvedValue(ok({ range: usage().range, next: null, items: [row({ id: 'f1', status: 'failed', promptTokens: null, completionTokens: null, cost: null, durationMs: 1200, httpStatus: 429, errorCode: 'rate_limited', errorType: 'rate_limit', failureOutcome: 'http_error' })] }));
    page(<AiLogsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    expect(await screen.findByText('Provider refused')).toBeTruthy();
    expect(screen.getByText('429')).toBeTruthy();
    expect(screen.getByText('rate_limited / rate_limit')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open the conversation' }).getAttribute('href')).toBe(`/tenant-activity/conversations/${ORG}/c1`);
    expect(screen.getByText(/never holds message text/)).toBeTruthy();
  });

  it('explains a request whose cost is not known yet', async () => {
    http.get.mockResolvedValue(ok({ range: usage().range, next: null, items: [row({ status: 'cost_pending', cost: null, costUnit: null, costReason: 'cost_absent' })] }));
    page(<AiLogsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show details' }));
    expect(await screen.findByText('cost_absent')).toBeTruthy();
    expect(screen.getByText('Cost pending')).toBeTruthy();
  });

  it('loads the next page with the cursor', async () => {
    http.get
      .mockResolvedValueOnce(ok({ range: usage().range, next: '2026-12-05T20:00:00.000Z|abc', items: [row({ id: 'r1' })] }))
      .mockResolvedValueOnce(ok({ range: usage().range, next: null, items: [row({ id: 'r2', model: 'vendor/model-z' })] }));
    page(<AiLogsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('vendor/model-z')).toBeTruthy();
    const [, config] = http.get.mock.calls[1] as [string, { params: Record<string, string> }];
    expect(config.params.before).toBe('2026-12-05T20:00:00.000Z|abc');
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('passes the status filter from the address to the API', async () => {
    http.get.mockResolvedValue(ok({ range: usage().range, next: null, items: [row()] }));
    page(<AiLogsPage />, '/?status=failed&range=30d');
    await screen.findByText('Answered');
    const [path, config] = http.get.mock.calls[0] as [string, { params: Record<string, string> }];
    expect(path).toBe('/admin/ai/logs');
    expect(config.params).toMatchObject({ status: 'failed', limit: '50' });
  });

  it('says plainly when nothing matches, and shows an error when the API refuses', async () => {
    http.get.mockResolvedValue(ok({ range: usage().range, next: null, items: [] }));
    const first = page(<AiLogsPage />);
    expect(await screen.findByText('No AI requests match')).toBeTruthy();
    first.unmount();
    http.get.mockRejectedValue(apiFailure(500, 'Boom'));
    page(<AiLogsPage />);
    expect(await screen.findByText("Couldn't load the AI logs")).toBeTruthy();
  });
});
