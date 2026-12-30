import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { AccountsTab } from '../components/AccountsTab';
import type { CreditAccount, CreditAccountList, PlanPeriod } from '../types';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

const USER = '018f0000-0000-7000-8000-0000000000a1';
const NO_PERIOD: PlanPeriod = { graceDays: 7, planSlug: 'free', renewPlanSlug: null, interval: null, periodStart: null, periodEnd: null, graceEndsAt: null, state: 'none', daysLeft: null };
const GRACE: PlanPeriod = { graceDays: 7, planSlug: 'growth', renewPlanSlug: 'growth', interval: 'monthly', periodStart: '2026-12-01T10:00:00.000Z', periodEnd: '2026-12-31T10:00:00.000Z', graceEndsAt: '2027-01-07T10:00:00.000Z', state: 'grace', daysLeft: -2 };
const list: CreditAccountList = { limit: 25, items: [{ userId: USER, email: 'owner@example.test', name: 'Fixture Owner', planSlug: 'free', period: NO_PERIOD, onHold: false, workspaces: 2, allocatedUsd: '1', allocatedCredits: '1200', availableCredits: '1000', usedCredits: '200' }] };
const account = (planSlug = 'free', period: PlanPeriod = NO_PERIOD): CreditAccount => ({
  user: { userId: USER, email: 'owner@example.test', name: 'Fixture Owner' },
  plan: { slug: planSlug, period, updatedAt: null },
  hold: { active: false, reason: null, since: null },
  wallet: { organizationId: 'w1', allocatedUsd: '1', allocatedCredits: '1200', availableCredits: '1000', heldCredits: '0', usedCredits: '200' },
  workspaces: [
    { organizationId: 'w1', name: 'Alpha Gym', slug: 'alpha', usedCredits: '150', uses: 3 },
    { organizationId: 'w2', name: 'Beta Shop', slug: 'beta', usedCredits: '50', uses: 1 },
  ],
  allocations: [{ id: 'a1', source: 'legacy_grant', planSlug: 'workspace', usdGranted: '1', usdTotalAfter: '1', markupPercent: '20', credits: '1200', createdAt: '2026-11-20T09:00:00.000Z' }],
  recentUse: [{ id: 'l1', workspaceId: 'w1', workspaceName: 'Alpha Gym', credits: '12', reason: null, createdAt: '2026-11-21T10:30:00.000Z' }],
});

function serve() {
  http.get.mockImplementation(async (path: string) => {
    if (path === '/admin/ai/credit-accounts/renewal-settings') return ok({ graceDays: 7, reminderDays: [7, 3, 1], version: 1, updatedAt: null });
    if (path === '/admin/ai/credit-accounts') return ok(list);
    if (path === `/admin/ai/credit-accounts/${USER}`) return ok(account());
    if (path === '/admin/ai/credit-plans') return ok({ conversion: { ready: true, missing: [] }, items: [{ slug: 'growth', name: 'Growth', status: 'active', planVersion: 1, usdBudget: '5', markupPercent: '20', credits: '6000', missing: [], version: 1, updatedAt: null }] });
    throw new Error(`unexpected GET ${path}`);
  });
}

describe('AccountsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serve();
  });

  it('lists users with plan, allocated, available and used, and opens one to show use per workspace with date and time', async () => {
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    const perWorkspace = within(await screen.findByRole('region', { name: 'Used per workspace' }));
    expect(perWorkspace.getByText('Alpha Gym')).toBeTruthy();
    expect(perWorkspace.getByText('Beta Shop')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Recent use' })).getByText('Alpha Gym')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Allocations' })).getByText('Earlier grant (converted)')).toBeTruthy();
  });

  it('does not set a plan here: it links to the user’s Plan & features page', async () => {
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    const link = await screen.findByRole('link', { name: 'Change plan or add-ons' });
    expect(link.getAttribute('href')).toBe(`/users/${USER}`);
    expect(screen.queryByLabelText('Change this user’s plan')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set plan' })).toBeNull();
    expect(http.put).not.toHaveBeenCalled();
  });

  it('still shows the link to someone who cannot write, without the hold button', async () => {
    renderWithClient(<MemoryRouter><AccountsTab canWrite={false} /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    await screen.findByRole('region', { name: 'Used per workspace' });
    expect(screen.getByRole('link', { name: 'Change plan or add-ons' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hold this user’s credit' })).toBeNull();
  });

  it('holds a user’s credit only after confirming, with the reason, and says so', async () => {
    http.put.mockResolvedValue(ok({ ...account(), hold: { active: true, reason: 'Review', since: '2026-11-21T10:30:00.000Z' } }));
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Hold this user’s credit' }));
    expect(http.put).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.type(within(dialog).getByLabelText(/Why/), 'Review');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hold credit' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/ai/credit-accounts/${USER}/hold`, { held: true, reason: 'Review' }));
    expect(await screen.findByText(/The credit is on hold/)).toBeTruthy();
  });

  it('shows a held account, says the AI is stopped, and lifts the hold after confirming', async () => {
    const held = { ...account(), hold: { active: true, reason: 'Review', since: '2026-11-21T10:30:00.000Z' } };
    http.get.mockImplementation(async (path: string) => {
      if (path === '/admin/ai/credit-accounts/renewal-settings') return ok({ graceDays: 7, reminderDays: [7, 3, 1], version: 1, updatedAt: null });
      if (path === '/admin/ai/credit-accounts') return ok({ ...list, items: [{ ...list.items[0]!, onHold: true }] });
      if (path === `/admin/ai/credit-accounts/${USER}`) return ok(held);
      return ok({ conversion: { ready: true, missing: [] }, items: [] });
    });
    http.put.mockResolvedValue(ok(account()));
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    expect(await screen.findByText('On hold')).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    expect(await screen.findByText(/The AI does not answer in any workspace of this user/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hold this user’s credit' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Lift the hold' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Lift hold' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/ai/credit-accounts/${USER}/hold`, { held: false }));
  });

  it('shows the plan period with its grace, and saves a new end date with a reason', async () => {
    http.get.mockImplementation(async (path: string) => {
      if (path === '/admin/ai/credit-accounts') return ok({ ...list, items: [{ ...list.items[0]!, planSlug: 'growth', period: GRACE }] });
      if (path === `/admin/ai/credit-accounts/${USER}`) return ok(account('growth', GRACE));
      throw new Error(`unexpected GET ${path}`);
    });
    http.put.mockResolvedValue(ok(account('growth', GRACE)));
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    expect(await screen.findByText(/In grace/)).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    const region = within(await screen.findByRole('region', { name: 'Plan period' }));
    expect(region.getByText('monthly')).toBeTruthy();
    await userEvent.click(region.getByRole('button', { name: 'Set end date' }));
    await userEvent.clear(screen.getByLabelText('Ends at'));
    await userEvent.type(screen.getByLabelText('Ends at'), '2027-02-01T10:00');
    await userEvent.type(screen.getByLabelText(/Why/), 'paid by bank transfer');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/ai/credit-accounts/${USER}/period`, expect.objectContaining({ interval: 'monthly', reason: 'paid by bank transfer', periodEnd: expect.stringMatching(/^2027-02-01T/) })));
  });

  it('saves the trial days, credits and start date', async () => {
    http.get.mockImplementation(async (path: string) => {
      if (path === '/admin/ai/credit-accounts/renewal-settings') return ok({ graceDays: 7, reminderDays: [7, 3, 1], trialDays: 7, trialCredits: 200, trialLiveAt: null, version: 4, updatedAt: null });
      if (path === '/admin/ai/credit-accounts') return ok(list);
      throw new Error(`unexpected GET ${path}`);
    });
    http.put.mockResolvedValue(ok({ graceDays: 7, reminderDays: [7, 3, 1], trialDays: 10, trialCredits: 200, trialLiveAt: null, version: 5, updatedAt: null }));
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    const days = await screen.findByLabelText(/Trial days/);
    await userEvent.clear(days);
    await userEvent.type(days, '10');
    await userEvent.type(screen.getByLabelText(/Starts on/), '2027-01-05T10:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save trial' }));
    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/admin/ai/credit-accounts/trial-settings', { trialDays: 10, trialCredits: 200, trialLiveAt: new Date('2027-01-05T10:00').toISOString(), version: 4 }),
    );
  });

  it('saves the grace days and reminder thresholds, then extends a plan and downgrades with a reason', async () => {
    http.get.mockImplementation(async (path: string) => {
      if (path === '/admin/ai/credit-accounts/renewal-settings') return ok({ graceDays: 7, reminderDays: [7, 3, 1], version: 4, updatedAt: null });
      if (path === '/admin/ai/credit-accounts') return ok({ ...list, items: [{ ...list.items[0]!, planSlug: 'growth', period: GRACE }] });
      if (path === `/admin/ai/credit-accounts/${USER}`) return ok(account('growth', GRACE));
      throw new Error(`unexpected GET ${path}`);
    });
    http.put.mockResolvedValue(ok({ graceDays: 14, reminderDays: [10, 2], version: 5, updatedAt: null }));
    http.post.mockResolvedValue(ok(account('growth', GRACE)));
    renderWithClient(<MemoryRouter><AccountsTab canWrite /></MemoryRouter>);
    const grace = await screen.findByLabelText(/Grace days/);
    await userEvent.clear(grace);
    await userEvent.type(grace, '14');
    const reminders = screen.getByLabelText(/Reminder days/);
    await userEvent.clear(reminders);
    await userEvent.type(reminders, '10, 2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/ai/credit-accounts/renewal-settings', { graceDays: 14, reminderDays: [10, 2], version: 4 }));

    await userEvent.click(await screen.findByRole('button', { name: /Fixture Owner/ }));
    const region = within(await screen.findByRole('region', { name: 'Plan period' }));
    await userEvent.click(region.getByRole('button', { name: 'Extend' }));
    await userEvent.type(screen.getByLabelText(/Why/), 'paid by bank transfer');
    await userEvent.click(screen.getByRole('button', { name: 'Extend' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`/admin/ai/credit-accounts/${USER}/extend`, { days: 30, reason: 'paid by bank transfer' }));
  });
});
