import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { PlanAndFeaturesPanel } from '../components/PlanAndFeaturesPanel';
import { subscription, USER } from './fixtures';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => false }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

const show = (data: ReturnType<typeof subscription>, canWrite = true) => renderWithClient(<MemoryRouter><PlanAndFeaturesPanel subscription={data} canWrite={canWrite} /></MemoryRouter>);

describe('PlanAndFeaturesPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the plan with Free first, what it includes in plain words, the add-ons and the workspaces', () => {
    show(subscription());
    const options = within(screen.getByLabelText('Plan')).getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Free', 'Growth']);
    const features = within(screen.getByRole('region', { name: 'Included features' }));
    expect(features.getByText('Website chat')).toBeTruthy();
    expect(features.getByText('AI agent')).toBeTruthy();
    const limits = within(screen.getByRole('region', { name: 'Included limits' }));
    expect(limits.getByText('1 GB')).toBeTruthy();
    expect(limits.getByText('Not included')).toBeTruthy();
    expect(limits.getByText('Unlimited')).toBeTruthy();
    expect(screen.getByText('Extra products')).toBeTruthy();
    expect(screen.getByText('Asked by email')).toBeTruthy();
    expect(screen.getByText('Alpha Gym')).toBeTruthy();
    expect(screen.getByText('Beta Shop')).toBeTruthy();
  });

  it('upgrades only after confirming, with the chosen plan', async () => {
    http.put.mockResolvedValue(ok(subscription({ plan: { slug: 'growth', name: 'Growth' } })));
    http.get.mockResolvedValue(ok(subscription()));
    show(subscription());
    expect((screen.getByRole('button', { name: 'Save plan' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText('Plan'), 'growth');
    await userEvent.click(screen.getByRole('button', { name: 'Save plan' }));
    expect(http.put).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Save plan' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/plan`, { planSlug: 'growth' }));
    expect(await screen.findByText('The plan is now Growth.')).toBeTruthy();
  });

  it('says why a plan change failed, in the API’s words', async () => {
    http.put.mockRejectedValue(apiFailure(404, 'No such plan'));
    show(subscription());
    await userEvent.selectOptions(screen.getByLabelText('Plan'), 'growth');
    await userEvent.click(screen.getByRole('button', { name: 'Save plan' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Save plan' }));
    expect(await screen.findByText('No such plan')).toBeTruthy();
  });

  it('shows what one unit adds for a limit add-on, and sends quantity and reason', async () => {
    http.put.mockResolvedValue(ok(subscription()));
    http.get.mockResolvedValue(ok(subscription()));
    show(subscription());
    await userEvent.selectOptions(screen.getByLabelText('Add-on'), 'extra-products');
    expect(screen.getByText('Each one adds +10 Products')).toBeTruthy();
    const dialog = screen.getByRole('button', { name: 'Add to this user' }).closest('form') as HTMLElement;
    await userEvent.clear(within(dialog).getByLabelText('Quantity'));
    await userEvent.type(within(dialog).getByLabelText('Quantity'), '3');
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Paid by bank');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to this user' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/addons/extra-products`, { quantity: 3, reason: 'Paid by bank' }));
  });

  it('adds a feature add-on with no quantity field', async () => {
    http.put.mockResolvedValue(ok(subscription()));
    http.get.mockResolvedValue(ok(subscription()));
    show(subscription());
    await userEvent.selectOptions(screen.getByLabelText('Add-on'), 'leads');
    const dialog = screen.getByRole('button', { name: 'Add to this user' }).closest('form') as HTMLElement;
    expect(within(dialog).queryByLabelText('Quantity')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to this user' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/addons/leads`, { quantity: 1 }));
  });

  it('rejects a bad quantity before asking the API', async () => {
    show(subscription());
    await userEvent.selectOptions(screen.getByLabelText('Add-on'), 'extra-products');
    const dialog = screen.getByRole('button', { name: 'Add to this user' }).closest('form') as HTMLElement;
    await userEvent.clear(within(dialog).getByLabelText('Quantity'));
    await userEvent.type(within(dialog).getByLabelText('Quantity'), '0');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to this user' }));
    expect(await within(dialog).findByText(/whole number, 1 or more/)).toBeTruthy();
    expect(http.put).not.toHaveBeenCalled();
  });

  it('lists enabled add-ons with price, shows the ones the plan includes as disabled, and hides switched-off ones', () => {
    show(subscription());
    const choices = within(screen.getByLabelText('Add-on')).getAllByRole('option').map((option) => option.textContent);
    expect(choices.some((text) => text?.startsWith('Old thing'))).toBe(false);
    expect(choices).toContain('Lead generation · $5.00');
    expect(choices).toContain('AI agent — Included in plan');
    const included = within(screen.getByLabelText('Add-on')).getByRole('option', { name: 'AI agent — Included in plan' }) as HTMLOptionElement;
    expect(included.disabled).toBe(true);
  });

  it('labels an add-on the plan now includes as “Included in plan”', () => {
    const data = subscription({ addons: [{ key: 'leads', name: 'Lead generation', kind: 'feature', quantity: 1, includedInPlan: true, reason: null, createdAt: '2026-11-20T09:00:00.000Z' }] });
    show(data);
    expect(screen.getByText('Included in plan')).toBeTruthy();
  });

  it('removes an add-on only after confirming', async () => {
    http.delete.mockResolvedValue(ok(subscription({ addons: [] })));
    http.get.mockResolvedValue(ok(subscription({ addons: [] })));
    show(subscription());
    await userEvent.click(screen.getByRole('button', { name: 'Remove Extra products' }));
    expect(http.delete).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith(`/admin/users/${USER}/addons/extra-products`));
  });

  it('is read-only without the permission to write', () => {
    show(subscription(), false);
    expect((screen.getByLabelText('Plan') as HTMLSelectElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Save plan' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove Extra products' })).toBeNull();
    expect(screen.queryByLabelText('Add-on')).toBeNull();
  });

  it('shows features with check marks', () => {
    show(subscription());
    const features = within(screen.getByRole('region', { name: 'Included features' }));
    expect(features.getAllByLabelText('Included').length).toBe(2);
    expect(features.getAllByLabelText('Not included').length).toBeGreaterThan(5);
  });

  it('shows the account name and email', () => {
    show(subscription());
    expect(screen.getByText('owner@example.test')).toBeTruthy();
  });

  it('says add-ons are created first, and links to the catalogue, when none is enabled', () => {
    show(subscription({ catalog: [] }));
    expect(screen.getByText('No add-ons yet. Create them first.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to Add-ons' }).getAttribute('href')).toBe('/admin/addon-catalog');
    expect(screen.queryByLabelText('Add-on')).toBeNull();
  });
});

describe('CreditBudgetCard in the panel', () => {
  beforeEach(() => vi.clearAllMocks());
  const wallet = (over = {}) => ({ organizationId: 'w1', allocatedUsd: '1', allocatedCredits: '1000', availableCredits: '250', heldCredits: '0', usedCredits: '750', ...over });
  const serveAccount = (w: ReturnType<typeof wallet>) =>
    http.get.mockImplementation(async (path: string) => {
      if (path === `/admin/ai/credit-accounts/${USER}`) return ok({ user: { userId: USER, email: 'x', name: 'x' }, plan: { slug: 'free', updatedAt: null }, hold: { active: false, reason: null, since: null }, wallet: w, workspaces: [], allocations: [], recentUse: [] });
      throw new Error(`unexpected GET ${path}`);
    });

  it('shows how much of the budget is used, live from the credit account', async () => {
    serveAccount(wallet());
    show(subscription());
    expect(await screen.findByText('75%')).toBeTruthy();
    expect(screen.getByText('750 credits')).toBeTruthy();
    expect(screen.getByText('250 credits')).toBeTruthy();
    expect(screen.getByText(/of plan budget/)).toBeTruthy();
  });

  it('says when the budget is used up', async () => {
    serveAccount(wallet({ availableCredits: '0', usedCredits: '1000' }));
    show(subscription());
    expect(await screen.findByText('The budget is used up.')).toBeTruthy();
  });

  it('says the figures are not available instead of showing zero', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    show(subscription());
    expect(await screen.findByText(/credit figures are not available/)).toBeTruthy();
  });
});
