import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { PlanAndFeaturesPanel } from '../components/PlanAndFeaturesPanel';
import { subscription, USER } from './fixtures';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

describe('PlanAndFeaturesPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the plan with Free first, what it includes in plain words, the add-ons and the workspaces', () => {
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    const options = within(screen.getByLabelText(/Current plan: Free/)).getAllByRole('option').map((option) => option.textContent);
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
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    expect((screen.getByRole('button', { name: 'Upgrade plan' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText(/Current plan/), 'growth');
    await userEvent.click(screen.getByRole('button', { name: 'Upgrade plan' }));
    expect(http.put).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Set plan' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/plan`, { planSlug: 'growth' }));
    expect(await screen.findByText('The plan is now Growth.')).toBeTruthy();
  });

  it('says why a plan change failed, in the API’s words', async () => {
    http.put.mockRejectedValue(apiFailure(404, 'No such plan'));
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    await userEvent.selectOptions(screen.getByLabelText(/Current plan/), 'growth');
    await userEvent.click(screen.getByRole('button', { name: 'Upgrade plan' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Set plan' }));
    expect(await screen.findByText('No such plan')).toBeTruthy();
  });

  it('adds a limit add-on with a quantity and a reason', async () => {
    http.put.mockResolvedValue(ok(subscription()));
    http.get.mockResolvedValue(ok(subscription()));
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    await userEvent.selectOptions(screen.getByLabelText('Add an add-on'), 'extra-products');
    await userEvent.click(screen.getByRole('button', { name: 'Add…' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('How many units'));
    await userEvent.type(within(dialog).getByLabelText('How many units'), '3');
    await userEvent.type(within(dialog).getByLabelText(/Why/), 'Paid by bank');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add add-on' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/addons/extra-products`, { quantity: 3, reason: 'Paid by bank' }));
  });

  it('adds a feature add-on with no quantity field', async () => {
    http.put.mockResolvedValue(ok(subscription()));
    http.get.mockResolvedValue(ok(subscription()));
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    await userEvent.selectOptions(screen.getByLabelText('Add an add-on'), 'leads');
    await userEvent.click(screen.getByRole('button', { name: 'Add…' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('How many units')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add add-on' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(`/admin/users/${USER}/addons/leads`, { quantity: 1 }));
  });

  it('rejects a bad quantity before asking the API', async () => {
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    await userEvent.selectOptions(screen.getByLabelText('Add an add-on'), 'extra-products');
    await userEvent.click(screen.getByRole('button', { name: 'Add…' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('How many units'));
    await userEvent.type(within(dialog).getByLabelText('How many units'), '0');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add add-on' }));
    expect(await within(dialog).findByText(/whole number, 1 or more/)).toBeTruthy();
    expect(http.put).not.toHaveBeenCalled();
  });

  it('offers no add-on the plan includes or that is switched off, and says which are included', () => {
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    const choices = within(screen.getByLabelText('Add an add-on')).getAllByRole('option').map((option) => option.textContent);
    expect(choices.some((text) => text?.startsWith('AI agent'))).toBe(false);
    expect(choices.some((text) => text?.startsWith('Old thing'))).toBe(false);
    expect(choices.some((text) => text?.startsWith('Lead generation'))).toBe(true);
    expect(screen.getByText(/Already in the plan, so they cannot be added: AI agent/)).toBeTruthy();
  });

  it('labels an add-on the plan now includes as “Included in plan”', () => {
    const data = subscription({ addons: [{ key: 'leads', name: 'Lead generation', kind: 'feature', quantity: 1, includedInPlan: true, reason: null, createdAt: '2026-11-20T09:00:00.000Z' }] });
    renderWithClient(<PlanAndFeaturesPanel subscription={data} canWrite />);
    expect(screen.getByText('Included in plan')).toBeTruthy();
  });

  it('removes an add-on only after confirming', async () => {
    http.delete.mockResolvedValue(ok(subscription({ addons: [] })));
    http.get.mockResolvedValue(ok(subscription({ addons: [] })));
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Extra products' }));
    expect(http.delete).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith(`/admin/users/${USER}/addons/extra-products`));
  });

  it('is read-only without the permission to write', () => {
    renderWithClient(<PlanAndFeaturesPanel subscription={subscription()} canWrite={false} />);
    expect((screen.getByLabelText(/Current plan/) as HTMLSelectElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Upgrade plan' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove Extra products' })).toBeNull();
    expect(screen.queryByLabelText('Add an add-on')).toBeNull();
  });
});
