import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { describeBrowser } from '../browser';
import LoginHistoryPage from '../pages/LoginHistoryPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get', Mock>;
const page = () =>
  renderWithClient(
    <MemoryRouter>
      <LoginHistoryPage />
    </MemoryRouter>,
  );

const CHROME_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const row = (patch: Record<string, unknown> = {}) => ({
  id: 'e1', at: '2026-12-05T20:00:00.000Z', outcome: 'success', reason: 'ok', adminId: 'a1', adminName: 'Ada Admin', adminEmail: 'ada@example.test', emailMasked: 'ad***@example.test', ipAddress: '203.0.113.9', userAgent: CHROME_MAC, ...patch,
});
const history = (patch: Record<string, unknown> = {}) => ({ available: true, last24Hours: { successes: 3, failures: 1, blocked: 0, failingAddresses: 1 }, items: [row()], next: null, ...patch });

beforeEach(() => vi.clearAllMocks());

describe('describeBrowser', () => {
  it('names the browser and system, and calls a script a script', () => {
    expect(describeBrowser(CHROME_MAC)).toBe('Chrome on macOS');
    expect(describeBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Gecko/20100101 Firefox/121.0')).toBe('Firefox on Windows');
    expect(describeBrowser('Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537 Edg/120')).toBe('Edge on Windows');
    expect(describeBrowser('curl/8.4.0')).toBe('A script');
    expect(describeBrowser(null)).toBe('Unknown');
  });
});

describe('LoginHistoryPage', () => {
  it('shows the 24-hour summary and who signed in from where', async () => {
    http.get.mockResolvedValue(ok(history()));
    page();
    expect(await screen.findByText('Ada Admin')).toBeTruthy();
    expect(screen.getByText('ada@example.test')).toBeTruthy();
    expect(screen.getByText('203.0.113.9')).toBeTruthy();
    expect(screen.getByText('Chrome on macOS')).toBeTruthy();
    expect(screen.getByText('Signed in (24 hours)')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a failed attempt with the reason, and an unknown email only masked', async () => {
    http.get.mockResolvedValue(ok(history({ items: [row({ id: 'e2', outcome: 'failure', reason: 'invalid_credentials', adminId: null, adminName: null, adminEmail: null, emailMasked: 'no***@example.test' })] })));
    page();
    expect(await screen.findByText('no***@example.test')).toBeTruthy();
    expect(within(screen.getByRole('table')).getByText('Failed')).toBeTruthy();
    expect(screen.getByText('Wrong email or password')).toBeTruthy();
    expect(screen.queryByText('nobody@example.test')).toBeNull();
  });

  it('shows a blocked attempt with why it was paused', async () => {
    http.get.mockResolvedValue(ok(history({ items: [row({ id: 'e3', outcome: 'blocked', reason: 'locked', adminId: null, adminName: null, adminEmail: null, emailMasked: 'ad***@example.test' })] })));
    page();
    expect(await screen.findByText('Paused after repeated failures')).toBeTruthy();
    expect(within(screen.getByRole('table')).getByText('Blocked')).toBeTruthy();
  });

  it('warns when there are many failures or any blocked attempt', async () => {
    http.get.mockResolvedValue(ok(history({ last24Hours: { successes: 1, failures: 12, blocked: 3, failingAddresses: 2 } })));
    page();
    expect((await screen.findByRole('alert')).textContent).toMatch(/12 failed and 3 blocked attempts in the last 24 hours, from 2 addresses/);
  });

  it('filters by outcome through the API', async () => {
    http.get.mockResolvedValue(ok(history()));
    page();
    await screen.findByText('Ada Admin');
    await userEvent.selectOptions(screen.getByLabelText('Outcome'), 'blocked');
    await vi.waitFor(() => expect(http.get.mock.calls.some(([, config]) => (config as { params: Record<string, unknown> }).params.outcome === 'blocked')).toBe(true));
  });

  it('loads the next page with the cursor', async () => {
    http.get.mockResolvedValueOnce(ok(history({ next: 'cursor-1', items: [row()] }))).mockResolvedValueOnce(ok(history({ next: null, items: [row({ id: 'e9', adminName: 'Bo Admin', adminEmail: 'bo@example.test' })] })));
    page();
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Bo Admin')).toBeTruthy();
    expect((http.get.mock.calls[1] as [string, { params: Record<string, unknown> }])[1].params.before).toBe('cursor-1');
  });

  it('says the log is not set up when the migration is missing, and still points to active sessions', async () => {
    http.get.mockResolvedValue(ok({ available: false, last24Hours: { successes: 0, failures: 0, blocked: 0, failingAddresses: 0 }, items: [], next: null }));
    page();
    expect(await screen.findByText('The sign-in log is not set up yet')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Active sessions' }).getAttribute('href')).toBe('/admin-users/sessions');
  });

  it('shows an error state when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page();
    expect(await screen.findByText("Couldn't load the sign-in history")).toBeTruthy();
  });
});
