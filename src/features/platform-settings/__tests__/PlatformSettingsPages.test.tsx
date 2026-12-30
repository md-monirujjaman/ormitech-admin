import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import FeatureFlagsPage from '../pages/FeatureFlagsPage';
import GeneralSettingsPage from '../pages/GeneralSettingsPage';
import MaintenancePage from '../pages/MaintenancePage';
import SystemConfigurationPage from '../pages/SystemConfigurationPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const WORKSPACES = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Gym Buddy', slug: 'gym-buddy' }, { id: '22222222-2222-4222-8222-222222222222', name: 'Glow Salon', slug: 'glow-salon' }];
vi.mock('@/features/organizations/hooks', () => ({ useOrganizations: ({ query }: { query?: string }) => ({ data: { items: WORKSPACES.filter((workspace) => !query || workspace.slug.includes(query)) } }) }));
const granted = vi.hoisted(() => ({ list: ['settings.read', 'settings.write', 'feature_flags.read', 'feature_flags.write'] as string[] }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: (permission?: string) => !permission || granted.list.includes(permission) }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;
const page = (ui: React.ReactElement) => renderWithClient(<MemoryRouter>{ui}</MemoryRouter>);

const setting = (key: string, label: string, value: string, isCustom = false) => ({ key, group: 'general', type: 'string', label, description: `${label} help`, value, default: value, isCustom, updatedAt: null, updatedByAdminId: null });
const SETTINGS = [setting('platform.name', 'Platform name', 'OrmiTech'), setting('platform.support_email', 'Support email', ''), setting('platform.default_currency', 'Default currency', 'BDT')];
const maintenanceState = (patch = {}) => ({ enabled: false, message: 'Back soon', expectedBackAt: null, updatedAt: null, updatedByAdminId: null, ...patch });
const flag = (patch = {}) => ({ id: 'f1', key: 'new-inbox', description: 'Rebuilt inbox', enabled: false, rollout: {}, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...patch });

beforeEach(() => {
  // Radix measures a switch with ResizeObserver, which jsdom does not have.
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.clearAllMocks();
  granted.list = ['settings.read', 'settings.write', 'feature_flags.read', 'feature_flags.write'];
});

describe('GeneralSettingsPage', () => {
  beforeEach(() => {
    http.get.mockImplementation(async (path: string) => (path === '/admin/settings' ? ok(SETTINGS) : Promise.reject(new Error(`unexpected GET ${path}`))));
  });

  it('shows each setting with whether it is customised', async () => {
    page(<GeneralSettingsPage />);
    expect(await screen.findByLabelText('Platform name')).toHaveProperty('value', 'OrmiTech');
    expect(screen.getAllByText('Default').length).toBe(3);
  });

  it('saves only what changed', async () => {
    http.put.mockResolvedValue(ok({ ...SETTINGS[1], value: 'help@example.com', isCustom: true }));
    page(<GeneralSettingsPage />);
    await userEvent.type(await screen.findByLabelText('Support email'), 'help@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledTimes(1));
    expect(http.put).toHaveBeenCalledWith('/admin/settings/platform.support_email', { value: 'help@example.com' });
  });

  it('shows the reason the API gives for a value it refuses, next to that field', async () => {
    http.put.mockRejectedValue(apiFailure(400, 'Validation failed', [{ field: 'value', messages: ['Currency must be a three-letter code such as BDT.'] }]));
    page(<GeneralSettingsPage />);
    const input = await screen.findByLabelText('Default currency');
    await userEvent.clear(input);
    await userEvent.type(input, 'dollars');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/three-letter code/)).toBeTruthy();
  });

  it('is read-only without the write permission', async () => {
    granted.list = ['settings.read'];
    page(<GeneralSettingsPage />);
    expect(await screen.findByLabelText('Platform name')).toHaveProperty('disabled', true);
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });
});

describe('MaintenancePage', () => {
  it('needs the word typed before it switches maintenance on, then sends the message', async () => {
    http.get.mockResolvedValue(ok(maintenanceState()));
    http.put.mockResolvedValue(ok(maintenanceState({ enabled: true })));
    page(<MaintenancePage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Switch on…' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Switch on' });
    expect(confirm).toHaveProperty('disabled', true);
    await userEvent.type(within(dialog).getByLabelText(/Type/), 'maintenance');
    expect(confirm).toHaveProperty('disabled', true);
    await userEvent.clear(within(dialog).getByLabelText(/Type/));
    await userEvent.type(within(dialog).getByLabelText(/Type/), 'MAINTENANCE');
    await userEvent.click(confirm);
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/maintenance', { enabled: true, message: 'Back soon', expectedBackAt: '' }));
  });

  it('switches off without a confirmation, and even while the message box holds something invalid', async () => {
    http.get.mockResolvedValue(ok(maintenanceState({ enabled: true, updatedAt: '2026-01-01T00:00:00Z' })));
    http.put.mockResolvedValue(ok(maintenanceState()));
    page(<MaintenancePage />);
    await userEvent.clear(await screen.findByLabelText('Message customers see'));
    await userEvent.click(screen.getByRole('button', { name: 'Switch off' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/maintenance', { enabled: false }));
  });

  it('cannot be switched on with an empty message', async () => {
    http.get.mockResolvedValue(ok(maintenanceState()));
    page(<MaintenancePage />);
    const message = await screen.findByLabelText('Message customers see');
    await userEvent.clear(message);
    expect(screen.getByRole('button', { name: 'Switch on…' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Write the message customers will see.')).toBeTruthy();
  });

  it('hides the controls without the write permission', async () => {
    granted.list = ['settings.read'];
    http.get.mockResolvedValue(ok(maintenanceState()));
    page(<MaintenancePage />);
    await screen.findByText(/being served normally/);
    expect(screen.queryByRole('button', { name: 'Switch on…' })).toBeNull();
  });
});

describe('FeatureFlagsPage', () => {
  it('lists flags and who each reaches', async () => {
    http.get.mockResolvedValue(ok([flag(), flag({ id: 'f2', key: 'beta-ai', enabled: true, rollout: { percentage: 25 } })]));
    page(<FeatureFlagsPage />);
    expect(await screen.findByText('new-inbox')).toBeTruthy();
    expect(screen.getByText('Applies to: 25% of workspaces')).toBeTruthy();
  });

  it('shows posts-publish as reaching no one without a named workspace, with no percentage and no everyone wording', async () => {
    http.get.mockResolvedValue(ok([flag({ key: 'posts-publish', enabled: true, rollout: { organizationIds: ['11111111-1111-4111-8111-111111111111'], percentage: 100 } }), flag({ id: 'f2', key: 'posts-publish-empty' })]));
    http.patch.mockResolvedValue(ok(flag()));
    page(<FeatureFlagsPage />);
    expect(await screen.findByText('Applies to: 1 named workspace')).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Share of workspaces (%)')).toBeNull();
    await userEvent.clear(within(dialog).getByPlaceholderText('One workspace id per line'));
    expect(within(dialog).getByText(/With none named, no workspace has it/)).toBeTruthy();
    expect(within(dialog).queryByRole('alert')).toBeNull();
    expect(dialog.textContent).not.toMatch(/everyone|every workspace/i);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalled());
    expect(http.patch.mock.calls[0]![1]).toMatchObject({ rollout: {} });
  });

  it('says so when there are none', async () => {
    http.get.mockResolvedValue(ok([]));
    page(<FeatureFlagsPage />);
    expect(await screen.findByText('No feature flags yet')).toBeTruthy();
  });

  it('creates a flag from the dialog', async () => {
    http.get.mockResolvedValue(ok([]));
    http.post.mockResolvedValue(ok(flag()));
    page(<FeatureFlagsPage />);
    await userEvent.click((await screen.findAllByRole('button', { name: 'New flag' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Key'), 'new-inbox');
    await userEvent.type(within(dialog).getByLabelText(/Share of workspaces/), '10');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create flag' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/feature-flags', { key: 'new-inbox', description: '', enabled: false, rollout: { percentage: 10 } }));
  });

  it('adds and removes a workspace by name, and warns when none is left', async () => {
    const [shop, salon] = WORKSPACES.map((workspace) => workspace.id);
    granted.list = [...granted.list, 'organizations.read'];
    http.get.mockResolvedValue(ok([flag({ enabled: true, rollout: { organizationIds: [shop] } })]));
    http.patch.mockResolvedValue(ok(flag()));
    page(<FeatureFlagsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Remove Gym Buddy' }));
    expect(within(dialog).getByRole('alert').textContent).toMatch(/every workspace/);
    await userEvent.type(within(dialog).getByLabelText('Find a workspace by name'), 'glow');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Add Glow Salon' }));
    expect(within(dialog).queryByRole('alert')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith('/admin/feature-flags/f1', { description: 'Rebuilt inbox', enabled: true, rollout: { organizationIds: [salon] } }));
  });

  it('switches a flag with the toggle', async () => {
    http.get.mockResolvedValue(ok([flag()]));
    http.patch.mockResolvedValue(ok(flag({ enabled: true })));
    page(<FeatureFlagsPage />);
    await userEvent.click(await screen.findByRole('switch', { name: 'Switch on new-inbox' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith('/admin/feature-flags/f1', { enabled: true }));
  });

  it('asks before deleting', async () => {
    http.get.mockResolvedValue(ok([flag()]));
    http.delete.mockResolvedValue(ok(null));
    page(<FeatureFlagsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(http.delete).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/admin/feature-flags/f1'));
  });

  it('shows no write controls without the permission', async () => {
    granted.list = ['feature_flags.read'];
    http.get.mockResolvedValue(ok([flag()]));
    page(<FeatureFlagsPage />);
    await screen.findByText('new-inbox');
    expect(screen.queryByRole('button', { name: 'New flag' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('shows the API error when the list cannot load', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    page(<FeatureFlagsPage />);
    expect(await screen.findByText("Couldn't load feature flags")).toBeTruthy();
  });
});

describe('SystemConfigurationPage', () => {
  it('shows the groups read-only', async () => {
    http.get.mockResolvedValue(ok({ groups: [{ title: 'Service', entries: [{ key: 'app.version', label: 'Version', value: '1.2.3' }, { key: 'app.swaggerEnabled', label: 'API documentation enabled', value: false }] }] }));
    page(<SystemConfigurationPage />);
    expect(await screen.findByText('1.2.3')).toBeTruthy();
    expect(screen.getByText('Off')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
