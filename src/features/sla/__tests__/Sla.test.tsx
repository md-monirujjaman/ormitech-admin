import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { formatMinutes } from '../format';
import EscalationsPage from '../pages/EscalationsPage';
import SlaPage from '../pages/SlaPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => true }) }));
const http = axiosClient as unknown as Record<'get' | 'put' | 'post' | 'patch' | 'delete', Mock>;

const setting = (key: string, value: string | boolean, type: 'string' | 'boolean' = 'boolean') => ({ key, label: key, description: '', type, value });
const overview = (patch: Record<string, unknown> = {}) => ({
  settings: [setting('sla.enabled', false), setting('sla.escalation_enabled', false), setting('sla.timezone', 'Asia/Dhaka', 'string'), setting('sla.business_hours_enabled', false)],
  hoursInEffect: false,
  policies: ['low', 'normal', 'high', 'urgent'].map((priority) => ({ priority, configured: priority === 'normal', firstResponseMinutes: priority === 'normal' ? 60 : null, resolutionMinutes: priority === 'normal' ? 480 : null, warningPercent: 80, enabled: priority === 'normal' })),
  categories: [{ category: 'billing_payment', label: 'Billing & Payment', priority: 'high' }],
  rules: [{ id: 'r1', name: 'Tell the owner', level: 1, trigger: 'first_response_breach', priority: null, action: 'notify_email', target: 'owner@example.com', enabled: false }],
  triggers: ['first_response_warning', 'first_response_breach', 'resolution_warning', 'resolution_breach'],
  actions: ['notify_super_admins', 'notify_email', 'assign_moderator'],
  report: { open: 2, atRisk: 1, breached: 1, last30Days: { measured: 5, firstResponseMet: 4, firstResponseMissed: 1, resolutionMet: 3, resolutionMissed: 0 } },
  openRequests: [{ id: 's1', subject: 'Cannot pay', category: 'billing_payment', status: 'waiting_for_moderator', assignedModeratorName: null, createdAt: '2026-12-09T00:00:00Z', priority: 'high', firstResponse: { state: 'breached', elapsedMinutes: 180, targetMinutes: 60 }, resolution: { state: 'ok', elapsedMinutes: 180, targetMinutes: 480 } }],
  events: [{ id: 'e1', sessionId: 's1', ruleName: 'Tell the owner', level: 1, trigger: 'first_response_breach', action: 'notify_email', result: 'done', detail: '1 of 1 emailed', at: '2026-12-09T03:00:00Z' }],
  ...patch,
});
const wrap = (page: React.ReactElement) => renderWithClient(<MemoryRouter>{page}</MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('formatMinutes', () => {
  it('reads as minutes, hours or days', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(180)).toBe('3 h');
    expect(formatMinutes(60 * 72)).toBe('3 days');
    expect(formatMinutes(null)).toBe('—');
  });
});

describe('SlaPage', () => {
  it('says measuring is off, and shows targets and how requests stand', async () => {
    http.get.mockResolvedValue(ok(overview()));
    wrap(<SlaPage />);
    expect(await screen.findByText(/Measuring is off/)).toBeTruthy();
    expect((screen.getByLabelText('normal first response minutes') as HTMLInputElement).value).toBe('60');
    expect(screen.getByText('Cannot pay')).toBeTruthy();
    expect(screen.getByText('Overdue', { selector: 'span, div' })).toBeTruthy();
  });

  it('saves a target and shows the API\'s refusal', async () => {
    http.get.mockResolvedValue(ok(overview()));
    http.put.mockResolvedValueOnce(ok({}));
    wrap(<SlaPage />);
    const first = await screen.findByLabelText('high first response minutes');
    await userEvent.type(first, '30');
    await userEvent.type(screen.getByLabelText('high resolution minutes'), '120');
    const row = first.closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/sla/policies/high', { firstResponseMinutes: 30, resolutionMinutes: 120, warningPercent: 80, enabled: false }));
    http.put.mockRejectedValueOnce(apiFailure(400, 'Validation failed', [{ field: 'resolutionMinutes', messages: ['too short'] }]));
    await userEvent.click(within(row).getByRole('button', { name: 'Save' }));
    expect(await within(row).findByRole('alert')).toBeTruthy();
  });

  it('shows why switching measuring on was refused', async () => {
    http.get.mockResolvedValue(ok(overview()));
    http.put.mockRejectedValueOnce(apiFailure(400, 'Set and enable at least one priority target first.'));
    wrap(<SlaPage />);
    await userEvent.click(await screen.findByRole('checkbox', { name: /sla\.enabled/ }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/sla/settings/sla.enabled', { value: true }));
    expect(await screen.findByText(/Set and enable at least one priority target first/)).toBeTruthy();
  });

  it('shows an error state when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    wrap(<SlaPage />);
    expect(await screen.findByText("Couldn't load SLA settings")).toBeTruthy();
  });
});

describe('EscalationsPage', () => {
  it('lists rules and what ran, and says escalation is off', async () => {
    http.get.mockResolvedValue(ok(overview()));
    wrap(<EscalationsPage />);
    expect(await screen.findByText(/Automatic escalation is off/)).toBeTruthy();
    expect(screen.getAllByText('Tell the owner').length).toBeGreaterThan(1);
    expect(screen.getByText('1 of 1 emailed')).toBeTruthy();
  });

  it('adds a rule off by default, and toggles one', async () => {
    http.get.mockResolvedValue(ok(overview()));
    http.post.mockResolvedValueOnce(ok({ id: 'r2' }));
    http.patch.mockResolvedValueOnce(ok({}));
    wrap(<EscalationsPage />);
    await userEvent.type(await screen.findByLabelText('Rule name'), 'Page the lead');
    await userEvent.click(screen.getByRole('button', { name: 'Add rule' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/sla/rules', { name: 'Page the lead', level: 1, trigger: 'first_response_breach', priority: null, action: 'notify_super_admins', target: null, enabled: false }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Tell the owner enabled' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith('/admin/sla/rules/r1', { enabled: true }));
  });

  it('shows the API refusal when the last rule cannot be turned off', async () => {
    http.get.mockResolvedValue(ok(overview({ rules: [{ id: 'r1', name: 'Only rule', level: 1, trigger: 'first_response_breach', priority: null, action: 'notify_super_admins', target: null, enabled: true }] })));
    http.patch.mockRejectedValueOnce(apiFailure(400, 'Turn off automatic escalation first, then disable or delete the last rule.'));
    wrap(<EscalationsPage />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Only rule enabled' }));
    expect(await screen.findByText(/Turn off automatic escalation first/)).toBeTruthy();
  });
});
