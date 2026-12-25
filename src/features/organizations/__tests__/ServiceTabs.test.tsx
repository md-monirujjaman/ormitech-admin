import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { BookingsTab } from '../components/tabs/BookingsTab';
import { ServicesTab } from '../components/tabs/ServicesTab';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), patch: vi.fn() } }));
const http = axiosClient as unknown as Record<'get' | 'patch', Mock>;
const page = <T,>(items: T[], more = {}) => ok({ items, meta: { page: 1, limit: 25, total: items.length, totalPages: 1 }, ...more });
const booking = (patch = {}) => ({ id: 'b1', code: 'A1B2C3', serviceName: 'Haircut', status: 'requested', holdExpired: true, source: 'ai', startsAt: '2026-12-30T04:00:00Z', endsAt: '2026-12-30T04:30:00Z', timezone: 'Asia/Dhaka', quantity: 1, guests: null, customerName: 'Karim', customerPhone: '01700000000', resourceName: 'Rahim', createdAt: '2026-12-25T00:00:00Z', ...patch });

beforeEach(() => vi.clearAllMocks());

describe('ServicesTab', () => {
  it('shows the services and what they are booked on, with nothing to change', async () => {
    http.get.mockResolvedValue(page([{ id: 's1', name: 'Haircut', status: 'active', price: 300, currency: 'BDT', priceUnit: 'fixed', durationMinutes: 30, branch: 'Gulshan', category: null, resourceName: 'Rahim', bookings: 4, createdAt: '2026-12-01T00:00:00Z' }], { resources: [{ id: 'r1', name: 'Rahim', kind: 'staff', capacity: 1 }] }));
    renderWithClient(<ServicesTab organizationId="o1" />);
    expect(await screen.findByText('300 BDT')).toBeTruthy();
    expect(screen.getByText('Gulshan')).toBeTruthy();
    expect(screen.getByText('1 at a time')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/organizations/o1/services', { params: { page: 1, search: undefined } });
  });
});

describe('BookingsTab', () => {
  it('confirms only after asking, in the workspace’s own time', async () => {
    http.get.mockResolvedValue(page([booking()]));
    http.patch.mockResolvedValue(ok({ id: 'b1', code: 'A1B2C3', status: 'confirmed' }));
    renderWithClient(<BookingsTab organizationId="o1" canWrite />);
    expect(await screen.findByText(/10:00/)).toBeTruthy();
    expect(screen.getByText('Not answered in time')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking A1B2C3' }));
    expect(http.patch).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Confirm booking' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith('/admin/organizations/o1/service-bookings/b1', { status: 'confirmed' }));
  });

  it('says why when the API refuses, and reads the list again', async () => {
    http.get.mockResolvedValue(page([booking({ status: 'confirmed', holdExpired: false })]));
    http.patch.mockRejectedValue(apiFailure(409, 'This booking is already done'));
    renderWithClient(<BookingsTab organizationId="o1" canWrite />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking A1B2C3' }));
    expect(screen.queryByRole('button', { name: 'Confirm booking A1B2C3' })).toBeNull();
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel booking' }));
    expect(await screen.findByText('This booking is already done')).toBeTruthy();
    expect(http.get.mock.calls.length).toBeGreaterThan(1);
  });

  it('has no buttons without the permission, or for a finished booking', async () => {
    http.get.mockResolvedValue(page([booking()]));
    const { unmount } = renderWithClient(<BookingsTab organizationId="o1" canWrite={false} />);
    await screen.findByText('A1B2C3');
    expect(screen.queryByRole('button', { name: /booking A1B2C3/ })).toBeNull();
    unmount();
    http.get.mockResolvedValue(page([booking({ status: 'done', holdExpired: false })]));
    renderWithClient(<BookingsTab organizationId="o1" canWrite />);
    await screen.findByText('done');
    expect(screen.queryByRole('button', { name: /booking A1B2C3/ })).toBeNull();
  });
});
