import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { describeAttempts, formatMs, reasonOf } from '../format';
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
