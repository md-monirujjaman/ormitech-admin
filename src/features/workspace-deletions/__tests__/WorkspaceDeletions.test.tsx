import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import WorkspaceDeletionsPage from '../pages/WorkspaceDeletionsPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get' | 'post', Mock>;

const row = (patch: Record<string, unknown> = {}) => ({
  id: '01a00000-0000-7000-8000-000000000001', name: 'Rafi Store', status: 'pending_deletion', state: 'scheduled', requestedAt: '2026-12-01T00:00:00.000Z', scheduledAt: '2026-12-31T00:00:00.000Z',
  daysRemaining: 20, attempts: 0, lastFailureAt: null, lastError: null, lastStep: null, purgedAt: null, ...patch,
});

beforeEach(() => vi.clearAllMocks());

describe('WorkspaceDeletionsPage', () => {
  it('lists waiting workspaces with the days left, and offers cancellation', async () => {
    http.get.mockResolvedValue(ok({ items: [row()], total: 1 }));
    renderWithClient(<WorkspaceDeletionsPage />);
    expect(await screen.findByText('Rafi Store')).toBeTruthy();
    expect(screen.getByText('Waiting (grace period)')).toBeTruthy();
    expect(screen.getByText('20')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel deletion' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Run purge now' })).toBeNull();
  });

  it('shows a failed purge with its step and reason, and offers a re-run', async () => {
    http.get.mockResolvedValue(ok({ items: [row({ state: 'failed', attempts: 2, lastStep: 'storage', lastError: 'storage: disk offline', daysRemaining: null })], total: 1 }));
    renderWithClient(<WorkspaceDeletionsPage />);
    expect(await screen.findByText('Purge failed')).toBeTruthy();
    expect(screen.getByText(/storage: storage: disk offline/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Run purge now' })).toBeTruthy();
  });

  it('shows a purged workspace without its name and with no actions', async () => {
    http.get.mockResolvedValue(ok({ items: [row({ name: null, status: 'deleted', state: 'purged', daysRemaining: null, purgedAt: '2027-01-01T00:00:00.000Z' })], total: 1 }));
    renderWithClient(<WorkspaceDeletionsPage />);
    expect(await screen.findByText('Deleted workspace')).toBeTruthy();
    expect(screen.getAllByText('Purged').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Cancel deletion|Run purge now/ })).toBeNull();
  });

  it('asks before cancelling, then cancels and reloads', async () => {
    http.get.mockResolvedValue(ok({ items: [row()], total: 1 }));
    http.post.mockResolvedValue(ok({ state: 'active' }));
    renderWithClient(<WorkspaceDeletionsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel deletion' }));
    expect(http.post).not.toHaveBeenCalled();
    const buttons = await screen.findAllByRole('button', { name: 'Cancel deletion' });
    await userEvent.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/workspace-deletions/01a00000-0000-7000-8000-000000000001/cancel'));
  });

  it('says so when the API refuses the cancellation', async () => {
    http.get.mockResolvedValue(ok({ items: [row()], total: 1 }));
    http.post.mockRejectedValue(apiFailure(409, 'The 30 days have ended'));
    renderWithClient(<WorkspaceDeletionsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel deletion' }));
    const buttons = await screen.findAllByRole('button', { name: 'Cancel deletion' });
    await userEvent.click(buttons[buttons.length - 1]!);
    expect((await screen.findByRole('alert')).textContent).toMatch(/30 days/);
  });

  it('shows the API error when the list cannot load', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Super admin only'));
    renderWithClient(<WorkspaceDeletionsPage />);
    expect(await screen.findByText(/Couldn't load the deletions/)).toBeTruthy();
  });
});
