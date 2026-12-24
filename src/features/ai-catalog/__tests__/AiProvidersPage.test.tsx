import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { ROLE_DEFINITIONS, resolvePermissions } from '@/lib/permissions';
import { NAV_SECTIONS, navDestinations } from '@/lib/navigation';
import { ROUTES } from '@/lib/constants';
import type { Permission } from '@/types/auth';
import AiProvidersPage from '../pages/AiProvidersPage';
import { gateway, model, ok, renderWithClient } from './testUtils';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const mode = vi.hoisted(() => ({ mock: false }));
vi.mock('@/api/dataSource', () => ({
  get isMockDataSource() {
    return mode.mock;
  },
}));
const granted = vi.hoisted(() => ({ list: [] as string[] }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: (permission?: string) => !permission || granted.list.includes(permission) }) }));
vi.mock('@/features/plans/hooks', () => ({ usePlans: () => ({ data: [], isLoading: false, isError: false, error: null, refetch: () => undefined }) }));
vi.mock('@/components/shared/MockDataNotice', () => ({ MockDataNotice: () => null }));

const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

describe('AiProvidersPage', () => {
  beforeEach(() => {
    mode.mock = false;
    granted.list = ['ai_providers.read', 'ai_providers.write'];
    http.get.mockImplementation(async (path: string) => (path === '/admin/ai/gateway' ? ok(gateway()) : path === '/admin/ai/models' ? ok([model()]) : ok([])));
  });

  it('shows the sections, with the connection first, and no provider or plan-access tab', async () => {
    renderWithClient(<AiProvidersPage view="gateway" />);
    expect(screen.getByRole('tab', { name: 'Connection' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Models' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Providers' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Plan access' })).toBeNull();
    expect(await screen.findByText('https://openrouter.ai/api/v1')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/ai/gateway');
  });

  it('moves between sections and loads each section’s data from the API', async () => {
    renderWithClient(<AiProvidersPage view="gateway" />);
    await screen.findByText('https://openrouter.ai/api/v1');
    await userEvent.click(screen.getByRole('tab', { name: 'Models' }));
    expect(await screen.findByText('Fixture A')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/ai/models');
  });

  it('opens routing and instructions as pages of their own, with the same data', async () => {
    http.get.mockImplementation(() => new Promise(() => undefined));
    const routing = renderWithClient(<AiProvidersPage view="routing" />);
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect(screen.queryByRole('tab', { name: 'Connection' })).toBeNull();
    expect(http.get).toHaveBeenCalledWith('/admin/ai/routing');
    routing.unmount();
    http.get.mockClear();
    renderWithClient(<AiProvidersPage view="instructions" />);
    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/admin/ai/routing'));
    expect(screen.queryByRole('tab', { name: 'Connection' })).toBeNull();
  });

  it('shows a notice after a connection test, which can be dismissed', async () => {
    http.post.mockResolvedValue(ok({ gateway: gateway(), check: { status: 'healthy', error: null } }));
    renderWithClient(<AiProvidersPage view="gateway" />);
    await screen.findByText('https://openrouter.ai/api/v1');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    const notice = (await screen.findAllByRole('status')).find((node) => node.textContent?.includes('OpenRouter accepted the key.'));
    expect(notice).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('OpenRouter accepted the key.', { selector: 'p.flex-1' })).toBeNull();
  });

  it('announces an error as an alert, and keeps it until it is dismissed', async () => {
    http.post.mockResolvedValue(ok({ gateway: gateway(), check: { status: 'unauthorized', error: 'http_401' } }));
    renderWithClient(<AiProvidersPage view="gateway" />);
    await screen.findByText('https://openrouter.ai/api/v1');
    await userEvent.click(screen.getByRole('button', { name: 'Test connection' }));
    await waitFor(() => expect(screen.getAllByRole('alert')[0]?.textContent).toContain('OpenRouter rejected the key (401).'));
  });

  it('hides every control that changes something from a viewer without write permission', async () => {
    granted.list = ['ai_providers.read'];
    renderWithClient(<AiProvidersPage view="gateway" />);
    await screen.findByText('https://openrouter.ai/api/v1');
    expect(screen.queryByRole('button', { name: /Test connection/ })).toBeNull();
  });

  describe('with the mock data source', () => {
    it('asks for the live API and does not request or show anything', async () => {
      mode.mock = true;
      renderWithClient(<AiProvidersPage view="gateway" />);
      expect(screen.getByText('This page needs the live API')).toBeTruthy();
      expect(screen.queryByRole('tab')).toBeNull();
      expect(document.body.textContent).not.toContain('openrouter.ai');
      expect(http.get).not.toHaveBeenCalled();
    });
  });
});

describe('who sees the AI providers section', () => {
  const holders = (permission: Permission) => ROLE_DEFINITIONS.filter((role) => role.permissions.includes(permission)).map((role) => role.name);

  it('is for super admins only, matching the API', () => {
    expect(holders('ai_providers.read')).toEqual(['SUPER_ADMIN']);
    expect(holders('ai_providers.write')).toEqual(['SUPER_ADMIN']);
    expect(resolvePermissions(['ADMIN'])).not.toContain('ai_providers.read');
    expect(resolvePermissions(['SUPPORT_ADMIN', 'BILLING_ADMIN', 'CONTENT_ADMIN', 'ANALYTICS_ADMIN'])).not.toContain('ai_providers.write');
    expect(resolvePermissions(['SUPER_ADMIN'])).toEqual(expect.arrayContaining(['ai_providers.read', 'ai_providers.write']));
  });

  it('has one navigation entry, behind that permission, next to the AI configuration', () => {
    const items = NAV_SECTIONS.flatMap((section) => section.items).flatMap(navDestinations);
    const entry = items.filter((item) => item.href === ROUTES.aiProviders);
    expect(entry).toHaveLength(1);
    expect(entry[0]?.permission).toBe('ai_providers.read');
    expect(ROUTES.aiProviders).toBe('/ai/providers');
    expect(items.find((item) => item.href === ROUTES.ai)?.permission).toBe('ai.read');
  });
});
