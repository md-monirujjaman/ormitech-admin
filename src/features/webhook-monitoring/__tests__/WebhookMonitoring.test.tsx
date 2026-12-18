import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { describeAttempts, formatMs, KIND_LABEL, REASON, reasonOf } from '../format';
import WebhookMonitoringPage from '../pages/WebhookMonitoringPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get', Mock>;
const page = () =>
  renderWithClient(
    <MemoryRouter>
      <WebhookMonitoringPage />
    </MemoryRouter>,
  );

const day = (patch: Record<string, unknown> = {}) => ({ day: '2026-12-06', deliveries: 10, events: 12, duplicates: 1, rejectedSignature: 0, unsupportedObject: 0, queueFailed: 0, processed: 9, ignored: 2, failed: 1, byChannel: { facebook: 12 }, ...patch });
const row = (patch: Record<string, unknown> = {}) => ({
  id: 'abc123def456', channel: 'whatsapp', kind: 'message', receivedAt: '2026-12-06T10:00:00.000Z', status: 'processed', deliveries: 1, failedAttempts: 0, final: false, organizationId: 'o1', organizationName: 'Alpha Shop', processedAt: '2026-12-06T10:00:01.000Z', durationMs: 42, totalMs: 1000, failureCode: null, ...patch,
});
const overview = (patch: Record<string, unknown> = {}) => ({
  collecting: true,
  retentionDays: 7,
  summary: { windowHours: 24, total: 12, accepted: 0, processed: 9, ignored: 2, failed: 1, redelivered: 1, byChannel: { whatsapp: 12 }, complete: true },
  days: [day({ day: '2026-12-05' }), day()],
  events: [row()],
  ...patch,
});

beforeEach(() => vi.clearAllMocks());

describe('format helpers', () => {
  it('formats durations', () => {
    expect(formatMs(null)).toBe('—');
    expect(formatMs(42)).toBe('42 ms');
    expect(formatMs(1500)).toBe('1.5 s');
    expect(formatMs(180_000)).toBe('3 min');
  });

  it('explains the one reason the API uses, and shows any other code as it is', () => {
    expect(reasonOf('NO_CONNECTED_CHANNEL')).toMatch(/No connected channel/);
    expect(reasonOf('ECONNRESET')).toBe('ECONNRESET');
    expect(reasonOf(null)).toBeNull();
  });

  it('describes retries for processed and failed events', () => {
    expect(describeAttempts({ status: 'processed', failedAttempts: 0, final: false })).toBe('—');
    expect(describeAttempts({ status: 'processed', failedAttempts: 2, final: false })).toBe('After 2 retries');
    expect(describeAttempts({ status: 'failed', failedAttempts: 1, final: false })).toBe('1 failed, will retry');
    expect(describeAttempts({ status: 'failed', failedAttempts: 3, final: true })).toBe('Gave up after 3 attempts');
    expect(describeAttempts({ status: 'ignored', failedAttempts: 0, final: false })).toBe('—');
  });
});

const NOTICE_REASONS = ['AMBIGUOUS_WABA', 'UNHANDLED_EVENT', 'SCOPE_NOT_VERIFIED', 'SCOPE_MISMATCH', 'NUMBER_NOT_IDENTIFIED', 'NUMBER_NOT_MATCHED', 'NUMBER_AMBIGUOUS', 'NOT_IN_ERROR', 'CREDENTIALS_NOT_VALID'];

describe('account notices', () => {
  it('has a readable label for the kind, so it can be filtered and shown', () => {
    expect(KIND_LABEL.account_notice).toBe('Account notice');
  });

  it.each(NOTICE_REASONS)('explains the reason %s in words, not as the raw code', (code) => {
    const text = reasonOf(code);
    expect(text).not.toBe(code);
    expect(text).toMatch(/[a-z]{3,} [a-z]{3,}/);
  });

  it('has no label that is an empty string, and none that repeats another', () => {
    const labels = Object.values(REASON);
    expect(labels.every((label) => label.trim().length > 10)).toBe(true);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it.each(['SOME_FUTURE_REASON', 'ECONNRESET', 'x', '<b>bold</b>'])('shows an unknown code %s exactly as it is', (code) => {
    expect(reasonOf(code)).toBe(code);
  });

  it('does not treat names inherited from Object as known reasons', () => {
    for (const code of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) expect(reasonOf(code)).toBe(code);
  });
});

describe('WebhookMonitoringPage', () => {
  it('shows the 24-hour summary, the events with workspace and handling time, and the daily counts', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    expect(await screen.findByText('Alpha Shop')).toBeTruthy();
    expect(screen.getByText('42 ms')).toBeTruthy();
    expect(screen.getByText('Events (24 hours)')).toBeTruthy();
    expect(screen.getByText('Delivered more than once')).toBeTruthy();
    expect(screen.getAllByText('Processed').length).toBeGreaterThan(1);
    expect(screen.getByText(/never a message or a payload/)).toBeTruthy();
    expect(screen.getByText('2026-12-06 (today)')).toBeTruthy();
  });

  it('shows an ignored event with why, a redelivered one with how many times, and a failed one with its attempts', async () => {
    http.get.mockResolvedValue(
      ok(overview({ events: [row({ id: 'a1', status: 'ignored', organizationName: null, failureCode: 'NO_CONNECTED_CHANNEL', durationMs: 3 }), row({ id: 'a2', deliveries: 3 }), row({ id: 'a3', status: 'failed', failedAttempts: 3, final: true, failureCode: 'ECONNRESET', durationMs: null })] })),
    );
    page();
    expect(await screen.findByText(/No connected channel matches this recipient/)).toBeTruthy();
    expect(screen.getByText('Delivered 3 times')).toBeTruthy();
    expect(screen.getByText('Gave up after 3 attempts')).toBeTruthy();
    expect(screen.getByText('ECONNRESET')).toBeTruthy();
  });

  it('warns when deliveries were refused for a bad signature', async () => {
    http.get.mockResolvedValue(ok(overview({ days: [day({ rejectedSignature: 4 })] })));
    page();
    expect((await screen.findByRole('alert')).textContent).toMatch(/4 deliveries were refused for a bad signature/);
  });

  it('asks the API with the chosen filters', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'failed');
    await userEvent.selectOptions(screen.getByLabelText('Channel'), 'whatsapp');
    await waitFor(() => expect(http.get.mock.calls.some(([, config]) => { const p = (config as { params: Record<string, string> }).params; return p.status === 'failed' && p.channel === 'whatsapp'; })).toBe(true));
    const last = http.get.mock.calls[http.get.mock.calls.length - 1] as [string, { params: Record<string, string> }];
    expect(last[0]).toBe('/admin/webhook-monitoring');
    expect(last[1].params).not.toHaveProperty('kind');
  });

  it('says plainly when nothing is recorded, with and without filters', async () => {
    http.get.mockResolvedValue(ok(overview({ events: [] })));
    page();
    expect(await screen.findByText('No events match')).toBeTruthy();
    expect(screen.getByText(/No webhook event has been recorded in the last seven days/)).toBeTruthy();
  });

  it('says so without Redis, and that webhooks still work', async () => {
    http.get.mockResolvedValue(ok(overview({ collecting: false, days: [], events: [] })));
    page();
    expect(await screen.findByText('Webhook events are not being recorded')).toBeTruthy();
    expect(screen.getByText(/still received and processed/)).toBeTruthy();
  });

  it('notes when the 24-hour figures are only the newest events', async () => {
    http.get.mockResolvedValue(ok(overview({ summary: { ...overview().summary, complete: false } })));
    page();
    expect(await screen.findByText(/count the newest events only/)).toBeTruthy();
  });

  it('shows an error state when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page();
    expect(await screen.findByText("Couldn't load webhook monitoring")).toBeTruthy();
  });
});

describe('WebhookMonitoringPage: account notices', () => {
  const notice = (patch: Record<string, unknown> = {}) => row({ id: 'n1', kind: 'account_notice', status: 'ignored', failureCode: 'SCOPE_NOT_VERIFIED', durationMs: 2, ...patch });

  it('shows an account notice by its label, with its reason explained', async () => {
    http.get.mockResolvedValue(ok(overview({ events: [notice({ organizationName: 'Notice Shop' })] })));
    page();
    expect(await screen.findByText('Notice Shop')).toBeTruthy();
    expect(screen.getAllByText('Account notice').length).toBeGreaterThan(1);
    expect(screen.getByText(/did not prove it was about this platform/)).toBeTruthy();
  });

  it('shows a reason added to the API later as the code it is, and a kind it does not know as that kind', async () => {
    http.get.mockResolvedValue(ok(overview({ events: [notice({ failureCode: 'BRAND_NEW_REASON' }), row({ id: 'k2', kind: 'brand_new_kind' })] })));
    page();
    expect(await screen.findByText('BRAND_NEW_REASON')).toBeTruthy();
    expect(screen.getByText('brand_new_kind')).toBeTruthy();
  });

  it('offers the account notice kind in the filter', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    const options = Array.from((screen.getByLabelText('Event kind') as HTMLSelectElement).options).map((option) => option.textContent);
    expect(options).toContain('Account notice');
  });

  const lastParams = () => (http.get.mock.calls[http.get.mock.calls.length - 1] as [string, { params: Record<string, string | number> }])[1].params;

  it('sends the account notice kind to the API like every other filter, with the page limit', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    await userEvent.selectOptions(screen.getByLabelText('Event kind'), 'account_notice');
    await waitFor(() => expect(http.get.mock.calls.some(([, config]) => (config as { params: Record<string, string> }).params.kind === 'account_notice')).toBe(true));
    expect(http.get.mock.calls[http.get.mock.calls.length - 1]![0]).toBe('/admin/webhook-monitoring');
    expect(lastParams()).toEqual({ limit: 100, kind: 'account_notice' });
  });

  it('shows what the API returns for that filter and does not filter it again in the browser', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    http.get.mockResolvedValue(ok(overview({ events: [notice({ id: 'n1', organizationName: 'Notice Shop' }), row({ id: 'm1', kind: 'message', organizationName: 'Message Shop' })] })));
    await userEvent.selectOptions(screen.getByLabelText('Event kind'), 'account_notice');
    // The page trusts the API: a message row in the answer is still shown, so any browser-side filtering would be caught here.
    expect(await screen.findByText('Notice Shop')).toBeTruthy();
    expect(screen.getByText('Message Shop')).toBeTruthy();
  });

  it('combines the account notice kind with the other filters in one API request', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    await userEvent.selectOptions(screen.getByLabelText('Event kind'), 'account_notice');
    await userEvent.selectOptions(screen.getByLabelText('Channel'), 'whatsapp');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'ignored');
    await waitFor(() => expect(lastParams()).toEqual({ limit: 100, kind: 'account_notice', channel: 'whatsapp', status: 'ignored' }));
  });

  it('stops sending the kind when the filter is cleared', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    await userEvent.selectOptions(screen.getByLabelText('Event kind'), 'account_notice');
    await waitFor(() => expect(lastParams()).toHaveProperty('kind', 'account_notice'));
    await userEvent.selectOptions(screen.getByLabelText('Event kind'), '');
    await waitFor(() => expect(lastParams()).not.toHaveProperty('kind'));
  });

  it('still sends every other kind to the API', async () => {
    http.get.mockResolvedValue(ok(overview()));
    page();
    await screen.findByText('Alpha Shop');
    await userEvent.selectOptions(screen.getByLabelText('Event kind'), 'comment');
    await waitFor(() => expect(http.get.mock.calls.some(([, config]) => (config as { params: Record<string, string> }).params.kind === 'comment')).toBe(true));
  });
});
