import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import AffiliatesPage from '../pages/AffiliatesPage';
import CouponsPage from '../pages/CouponsPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const granted = vi.hoisted(() => ({ write: true }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => granted.write }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch', Mock>;
const wrap = (page: React.ReactElement) => renderWithClient(<MemoryRouter>{page}</MemoryRouter>);

const coupon = (patch: Record<string, unknown> = {}) => ({ id: 'c1', code: 'SPRING-10', name: 'Spring', description: null, discountType: 'percentage', discountValue: '10.00', currency: null, maxDiscountAmount: null, minPurchaseAmount: '100.00', startsAt: null, endsAt: null, maxRedemptions: 5, perOrgLimit: 1, redemptionCount: 2, status: 'disabled', ...patch });
const overview = (patch: Record<string, unknown> = {}) => ({
  enabled: false,
  affiliates: [{ id: 'a1', name: 'Ayesha', email: 'a@example.com', status: 'pending', codes: [{ code: 'AYESHA10', active: true }], referrals: 1, converted: 0 }],
  rules: [{ id: 'r1', name: 'Five percent', commission_type: 'percentage', value: '5.00', currency: null, enabled: false }],
  referrals: [{ id: 'f1', code: 'AYESHA10', status: 'referred', affiliate_name: 'Ayesha', organization_name: 'Acme', referred_organization_id: 'o1', created_at: '2026-12-09T00:00:00Z' }],
  commissions: [{ id: 'm1', rule_name: 'Five percent', basis_amount: '1000.00', currency: 'BDT', amount: '50.00', status: 'pending', affiliate_name: 'Ayesha', review_note: null }],
  report: [{ status: 'pending', currency: 'BDT', n: 1, total: '50.00' }],
  ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  granted.write = true;
});

describe('CouponsPage', () => {
  it('shows the feature off and a coupon disabled, then enables it', async () => {
    http.get.mockResolvedValue(ok({ enabled: false, coupons: [coupon()] }));
    http.patch.mockResolvedValueOnce(ok({}));
    wrap(<CouponsPage />);
    expect(await screen.findByText('Platform coupons are off')).toBeTruthy();
    expect(screen.getByText('disabled')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Enable SPRING-10' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith('/admin/coupons/c1', { status: 'active' }));
  });

  it('creates a coupon disabled and shows the API refusal', async () => {
    http.get.mockResolvedValue(ok({ enabled: false, coupons: [] }));
    http.post.mockRejectedValueOnce(apiFailure(409, 'A coupon with that code already exists.'));
    wrap(<CouponsPage />);
    await userEvent.type(await screen.findByLabelText('Coupon code'), 'SPRING-10');
    await userEvent.type(screen.getByLabelText('Coupon name'), 'Spring');
    await userEvent.type(screen.getByLabelText('Discount value'), '10');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/coupons', { code: 'SPRING-10', name: 'Spring', discountType: 'percentage', discountValue: '10', perOrgLimit: 1 }));
    expect(await screen.findByText(/already exists/)).toBeTruthy();
  });

  it('switches the feature on and reports a dry-run check', async () => {
    http.get.mockResolvedValue(ok({ enabled: false, coupons: [coupon({ status: 'active' })] }));
    http.put.mockResolvedValueOnce(ok({}));
    http.post.mockResolvedValueOnce(ok({ ok: false, reason: 'This coupon has expired.' }));
    wrap(<CouponsPage />);
    await userEvent.click(await screen.findByRole('checkbox'));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/coupons/switch', { value: true }));
    await userEvent.type(screen.getByLabelText('Check code'), 'SPRING-10');
    await userEvent.type(screen.getByLabelText('Workspace ID'), 'o1');
    await userEvent.type(screen.getByLabelText('Check amount'), '200');
    await userEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText(/Not eligible: This coupon has expired/)).toBeTruthy();
  });

  it('is read-only without write permission, and an archived coupon has no actions', async () => {
    granted.write = false;
    http.get.mockResolvedValue(ok({ enabled: true, coupons: [coupon({ status: 'archived' })] }));
    wrap(<CouponsPage />);
    await screen.findByText('SPRING-10');
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Archive|Enable|Disable/ })).toBeNull();
  });

  it('shows an error state when refused', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    wrap(<CouponsPage />);
    expect(await screen.findByText("Couldn't load coupons")).toBeTruthy();
  });
});

describe('AffiliatesPage', () => {
  it('states that nothing is paid and that the programme is off', async () => {
    http.get.mockResolvedValue(ok(overview()));
    wrap(<AffiliatesPage />);
    expect(await screen.findByText('The affiliate programme is off')).toBeTruthy();
    expect(screen.getByText(/Nothing here pays anyone/)).toBeTruthy();
    expect(screen.getByText('pending: 1 (50.00 BDT)')).toBeTruthy();
  });

  it('reviews a pending commission; no "paid" action exists', async () => {
    http.get.mockResolvedValue(ok(overview()));
    http.post.mockResolvedValueOnce(ok({}));
    wrap(<AffiliatesPage />);
    expect(screen.queryByRole('button', { name: /pay/i })).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Approve commission for Ayesha' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/affiliates/commissions/m1/review', { decision: 'approved' }));
  });

  it('converts a referral on an entered amount and shows the API refusal', async () => {
    http.get.mockResolvedValue(ok(overview()));
    http.post.mockRejectedValueOnce(apiFailure(400, 'The affiliate programme is switched off.'));
    wrap(<AffiliatesPage />);
    await userEvent.type(await screen.findByLabelText('Amount for AYESHA10 Acme'), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Convert Acme' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/affiliates/referrals/f1/convert', { basisAmount: '1000', currency: 'BDT' }));
    expect(await screen.findByText(/switched off/)).toBeTruthy();
  });

  it('adds a rule off and an affiliate pending', async () => {
    http.get.mockResolvedValue(ok(overview({ rules: [], affiliates: [] })));
    http.post.mockResolvedValue(ok({}));
    wrap(<AffiliatesPage />);
    await userEvent.type(await screen.findByLabelText('Rule name'), 'Flat');
    await userEvent.type(screen.getByLabelText('Commission value'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Add rule (off)' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/affiliates/rules', { name: 'Flat', commissionType: 'percentage', value: '3', enabled: false }));
    await userEvent.type(screen.getByLabelText('Affiliate name'), 'Rafi');
    await userEvent.type(screen.getByLabelText('Affiliate email'), 'r@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Add affiliate (pending)' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/affiliates', { name: 'Rafi', email: 'r@example.com' }));
  });

  it('is read-only without write permission', async () => {
    granted.write = false;
    http.get.mockResolvedValue(ok(overview()));
    wrap(<AffiliatesPage />);
    await screen.findByText('Ayesha', { selector: 'td' }).catch(() => undefined);
    expect(screen.queryByRole('button', { name: /Approve|Convert|Add rule|Add affiliate/ })).toBeNull();
  });
});
