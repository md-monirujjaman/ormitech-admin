import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import IntegrationsPage from '../pages/IntegrationsPage';
import PlatformApiKeysPage from '../pages/PlatformApiKeysPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
const granted = vi.hoisted(() => ({ write: true }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => granted.write }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'delete', Mock>;
const wrap = (page: React.ReactElement) => renderWithClient(<MemoryRouter>{page}</MemoryRouter>);

const list = (keys: unknown[] = []) => ({ scopes: [{ scope: 'platform:read', label: 'Read platform status' }, { scope: 'analytics:read', label: 'Read analytics' }], keys });
const row = (patch: Record<string, unknown> = {}) => ({ id: 'k1', name: 'Reporting', prefix: 'ok_live_AbCdEf', scopes: ['platform:read'], status: 'active', expiresAt: null, revokedAt: null, lastUsedAt: null, createdAt: '2026-12-09T00:00:00Z', createdBy: 'Boss', ...patch });

beforeEach(() => {
  vi.clearAllMocks();
  granted.write = true;
});

describe('PlatformApiKeysPage', () => {
  it('lists keys by prefix only', async () => {
    http.get.mockResolvedValue(ok(list([row()])));
    wrap(<PlatformApiKeysPage />);
    expect(await screen.findByText('Reporting')).toBeTruthy();
    expect(screen.getByText('ok_live_AbCdEf…')).toBeTruthy();
    expect(screen.getAllByText("Never").length).toBe(2);
  });

  it('creates a key, shows it once, and hides it when dismissed', async () => {
    http.get.mockResolvedValue(ok(list()));
    http.post.mockResolvedValueOnce(ok({ id: 'k2', name: 'New', prefix: 'ok_live_zzzzzz', scopes: ['platform:read'], expiresAt: null, key: 'ok_live_FULLSECRETKEYVALUE' }));
    wrap(<PlatformApiKeysPage />);
    await userEvent.type(await screen.findByLabelText('Key name'), 'New');
    const create = screen.getByRole('button', { name: 'Create key' });
    expect((create as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole('checkbox', { name: /platform:read/ }));
    await userEvent.click(create);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/platform-api-keys', { name: 'New', scopes: ['platform:read'] }));
    expect(await screen.findByText('ok_live_FULLSECRETKEYVALUE')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'I have saved it' }));
    expect(screen.queryByText('ok_live_FULLSECRETKEYVALUE')).toBeNull();
  });

  it('revokes an active key and shows the API refusal', async () => {
    http.get.mockResolvedValue(ok(list([row(), row({ id: 'k3', name: 'Old', status: 'revoked' })])));
    http.delete.mockRejectedValueOnce(apiFailure(404, 'API key not found'));
    wrap(<PlatformApiKeysPage />);
    expect(screen.queryByRole('button', { name: 'Revoke Old' })).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Revoke Reporting' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/admin/platform-api-keys/k1'));
    expect(await screen.findByText(/API key not found/)).toBeTruthy();
  });

  it('is read-only without write permission', async () => {
    granted.write = false;
    http.get.mockResolvedValue(ok(list([row()])));
    wrap(<PlatformApiKeysPage />);
    await screen.findByText('Reporting');
    expect(screen.queryByRole('button', { name: 'Create key' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke Reporting' })).toBeNull();
  });

  it('shows an error state when refused', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    wrap(<PlatformApiKeysPage />);
    expect(await screen.findByText("Couldn't load API keys")).toBeTruthy();
  });
});

describe('IntegrationsPage', () => {
  it('shows counts per integration', async () => {
    http.get.mockResolvedValue(ok({ integrations: [{ key: 'facebook', name: 'Facebook Messenger', description: null, availability: 'available', connected: 4, error: 2, pending: 1, disconnected: 0, workspaces: 3, lastHealthCheckAt: null }] }));
    wrap(<IntegrationsPage />);
    expect(await screen.findByText('Facebook Messenger')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('says so when there are none', async () => {
    http.get.mockResolvedValue(ok({ integrations: [] }));
    wrap(<IntegrationsPage />);
    expect(await screen.findByText(/No integrations are defined/)).toBeTruthy();
  });
});
