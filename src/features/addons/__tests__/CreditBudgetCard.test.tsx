import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { CreditBudgetCard } from '../components/CreditBudgetCard';
import { USER } from './fixtures';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const permissions = vi.hoisted(() => ({ canWrite: true }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => permissions.canWrite }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

const account = {
  user: { userId: USER, email: 'x', name: 'x' },
  plan: { slug: 'free', updatedAt: null },
  hold: { active: false, reason: null, since: null },
  wallet: { organizationId: 'w1', allocatedUsd: '1', allocatedCredits: '1000', availableCredits: '0', heldCredits: '0', usedCredits: '1000' },
  workspaces: [],
  allocations: [],
  recentUse: [],
};

async function fill(usd: string, reason = 'Customer paid by bank') {
  await userEvent.type(await screen.findByLabelText('Extra budget (USD)'), usd);
  await userEvent.type(screen.getByLabelText(/Why/), reason);
  await userEvent.click(screen.getByRole('button', { name: 'Add extra budget' }));
}

describe('CreditBudgetCard extra budget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissions.canWrite = true;
    http.get.mockResolvedValue(ok(account));
  });

  it('adds extra budget only after confirming, with one idempotency key, and says how many credits were added', async () => {
    http.post.mockResolvedValue(ok({ ...account, credits: '12600.00000000', replay: false }));
    renderWithClient(<CreditBudgetCard userId={USER} />);
    await fill('5');
    expect(http.post).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Add extra budget' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    const [path, body] = http.post.mock.calls[0]!;
    expect(path).toBe(`/admin/ai/credit-accounts/${USER}/top-up`);
    expect(body).toMatchObject({ usd: '5', reason: 'Customer paid by bank' });
    expect(String(body.idempotencyKey).length).toBeGreaterThanOrEqual(8);
    expect(await screen.findByText(/Added 12,?600 credits/)).toBeTruthy();
  });

  it('refuses more than $50 before asking the API', async () => {
    renderWithClient(<CreditBudgetCard userId={USER} />);
    await fill('50.01');
    expect(await screen.findByText('Add at most $50 at a time.')).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('refuses a bad amount and a missing reason', async () => {
    renderWithClient(<CreditBudgetCard userId={USER} />);
    await fill('abc');
    expect(await screen.findByText(/Type an amount in USD/)).toBeTruthy();
    await userEvent.clear(screen.getByLabelText('Extra budget (USD)'));
    await userEvent.type(screen.getByLabelText('Extra budget (USD)'), '5');
    await userEvent.clear(screen.getByLabelText(/Why/));
    await userEvent.click(screen.getByRole('button', { name: 'Add extra budget' }));
    expect(await screen.findByText('Say why, in a few words.')).toBeTruthy();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('shows the API’s refusal in the dialog', async () => {
    http.post.mockRejectedValue(apiFailure(409, 'Nothing to add: not decided yet: markup'));
    renderWithClient(<CreditBudgetCard userId={USER} />);
    await fill('5');
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Add extra budget' }));
    expect(await screen.findByText('Nothing to add: not decided yet: markup')).toBeTruthy();
  });

  it('has no form without permission to write credit', async () => {
    permissions.canWrite = false;
    renderWithClient(<CreditBudgetCard userId={USER} />);
    await screen.findByText('The budget is used up.');
    expect(screen.queryByLabelText('Extra budget (USD)')).toBeNull();
  });
});
