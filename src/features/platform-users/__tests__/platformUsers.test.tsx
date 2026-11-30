import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { AdminSessionsPanel } from '@/features/admins/components/AdminSessionsPanel';
import { describeDevice } from '@/features/admins/device';
import { NAV_SECTIONS } from '@/lib/navigation';
import { ROUTES } from '@/lib/constants';
import UsersPage from '../pages/UsersPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), delete: vi.fn() }, setAccessToken: vi.fn(), setUnauthorizedHandler: vi.fn() }));
const http = axiosClient as unknown as Record<'get' | 'delete', Mock>;

const user = (id: string, overrides = {}) => ({
  id,
  name: `Person ${id}`,
  email: `${id}@example.test`,
  status: 'active',
  lastActiveAt: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  memberships: [{ organizationId: `org-${id}`, organizationName: `Org ${id}`, role: 'owner', status: 'active' }],
  ...overrides,
});
const page = (items: unknown[]) => ok({ items, meta: { page: 1, limit: 20, total: items.length, totalPages: 1 } });

describe('Platform users page', () => {
  it('lists people from the users endpoint with the organizations they belong to', async () => {
    http.get.mockResolvedValue(page([user('a'), user('b', { status: 'disabled', memberships: [] })]));
    renderWithClient(<MemoryRouter><UsersPage /></MemoryRouter>);

    expect(await screen.findByText('Person a')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/users', { params: { search: undefined, status: undefined, page: 1, limit: 20 } });
    expect(screen.getByRole('link', { name: /Org a/ }).getAttribute('href')).toBe('/organizations/org-a');
    expect(screen.getByText('None')).toBeTruthy();
    expect(screen.getByText('disabled')).toBeTruthy();
  });

  it('searches on the server after the typing pauses', async () => {
    http.get.mockResolvedValue(page([user('a')]));
    renderWithClient(<MemoryRouter><UsersPage /></MemoryRouter>);
    await screen.findByText('Person a');

    await userEvent.type(screen.getByLabelText('Search users'), 'zed');
    await waitFor(() => expect(http.get).toHaveBeenLastCalledWith('/admin/users', { params: { search: 'zed', status: undefined, page: 1, limit: 20 } }));
  });

  it('shows the API error with a retry', async () => {
    http.get.mockRejectedValue(apiFailure(500, 'Boom'));
    renderWithClient(<MemoryRouter><UsersPage /></MemoryRouter>);
    expect(await screen.findByText("Couldn't load users")).toBeTruthy();
  });
});

const session = (id: string, current = false) => ({
  id,
  adminId: `admin-${id}`,
  adminName: `Admin ${id}`,
  adminEmail: `${id}@ormitech.test`,
  ipAddress: '203.0.113.9',
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
  createdAt: '2026-11-30T08:00:00.000Z',
  lastSeenAt: '2026-11-30T09:00:00.000Z',
  expiresAt: '2026-12-07T08:00:00.000Z',
  current,
});

describe('Active admin sessions', () => {
  it('disables ending the session in use, and ends another after confirmation', async () => {
    http.get.mockResolvedValue(ok([session('me', true), session('other')]));
    http.delete.mockResolvedValue(ok({ ended: true }));
    renderWithClient(<AdminSessionsPanel />);

    expect(await screen.findByText('This session')).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: /End session/ });
    expect((buttons[0] as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(buttons[1] as HTMLElement);
    expect(await screen.findByText(/will be signed out of Chrome on macOS/)).toBeTruthy();
    expect(http.delete).not.toHaveBeenCalled();
    const confirm = screen.getAllByRole('button', { name: 'End session' }).at(-1) as HTMLElement;
    await userEvent.click(confirm);

    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/admin/sessions/other'));
  });

  it('shows why the API refused', async () => {
    http.get.mockResolvedValue(ok([session('other')]));
    http.delete.mockRejectedValue(apiFailure(404, 'Session not found, or already ended'));
    renderWithClient(<AdminSessionsPanel />);

    await userEvent.click((await screen.findAllByRole('button', { name: /End session/ }))[0] as HTMLElement);
    await userEvent.click(screen.getAllByRole('button', { name: 'End session' }).at(-1) as HTMLElement);
    expect(await screen.findByText('Session not found, or already ended')).toBeTruthy();
  });
});

describe('describeDevice', () => {
  it('names the common browsers and systems, and says so when it cannot', () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0) Firefox/121.0')).toBe('Firefox on Windows');
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe('Safari on iOS');
    expect(describeDevice('curl/8.0')).toBe('Unknown device');
    expect(describeDevice(null)).toBe('Unknown device');
  });
});

describe('Navigation', () => {
  it('has no entry left that is only a placeholder page', () => {
    const hrefs = NAV_SECTIONS.flatMap((section) => section.items.map((item) => item.href));
    for (const gone of ['/api', '/webhooks', '/integrations', '/jobs', '/security-events', '/settings', '/notifications', '/feature-flags', '/support']) {
      expect(hrefs).not.toContain(gone);
    }
    expect(hrefs).toContain(ROUTES.users);
  });
});

describe('Sidebar structure', () => {
  const items = NAV_SECTIONS.flatMap((section) => section.items);

  it('has the eleven planned sections, in order', () => {
    expect(NAV_SECTIONS.map((section) => section.label)).toEqual([
      'Overview',
      'Customers',
      'Product Management',
      'AI Management',
      'Billing & Finance',
      'Content Management',
      'Platform & Infrastructure',
      'Security & Access',
      'Support Center',
      'Communication',
      'Settings',
    ]);
  });

  it('marks every entry without a page as Soon, under /soon/, and never a real entry', () => {
    const soon = items.filter((item) => item.soon);
    expect(soon.length).toBeGreaterThan(0);
    for (const item of soon) {
      expect(item.href.startsWith('/soon/')).toBe(true);
      expect(item.badge).toBe('Soon');
      expect(item.permission).toBeUndefined();
    }
    for (const item of items.filter((entry) => !entry.soon)) expect(item.href.startsWith('/soon/')).toBe(false);
  });

  it('gives every entry its own address', () => {
    const hrefs = items.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
