import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import ApplicationLogsPage from '../pages/ApplicationLogsPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get', Mock>;

const entry = (id: number, patch: Record<string, unknown> = {}) => ({ id, at: '2026-12-09T10:00:00Z', level: 'error', source: 'Orders', message: `boom ${id}`, requestId: 'req-1', ...patch });
const response = (patch: Record<string, unknown> = {}) => ({ items: [entry(2), entry(1, { level: 'warn', requestId: null })], matched: 2, total: 2, byLevel: { warn: 1, error: 1, fatal: 0 }, sources: ['Orders'], keeps: '', startedAt: '2026-12-09T09:00:00Z', ...patch });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ApplicationLogsPage', () => {
  it('lists entries with level, source, message and request id', async () => {
    http.get.mockResolvedValue(ok(response()));
    renderWithClient(<MemoryRouter><ApplicationLogsPage /></MemoryRouter>);
    expect(await screen.findByText('boom 2')).toBeTruthy();
    expect(screen.getByText('boom 1')).toBeTruthy();
    expect(screen.getByText('2 kept')).toBeTruthy();
  });

  it('sends the filters to the API', async () => {
    http.get.mockResolvedValue(ok(response()));
    renderWithClient(<MemoryRouter><ApplicationLogsPage /></MemoryRouter>);
    await screen.findByText('boom 2');
    await userEvent.selectOptions(screen.getByLabelText('Level'), 'error');
    await waitFor(() => expect(http.get).toHaveBeenLastCalledWith('/admin/application-logs', { params: { limit: 200, level: 'error' } }));
  });

  it('filters to one request when its id is clicked', async () => {
    http.get.mockResolvedValue(ok(response()));
    renderWithClient(<MemoryRouter><ApplicationLogsPage /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'req-1' }));
    await waitFor(() => expect(http.get).toHaveBeenLastCalledWith('/admin/application-logs', { params: { limit: 200, requestId: 'req-1' } }));
  });

  it('says when nothing was logged', async () => {
    http.get.mockResolvedValueOnce(ok(response({ items: [], matched: 0, total: 0, byLevel: { warn: 0, error: 0, fatal: 0 }, sources: [] })));
    renderWithClient(<MemoryRouter><ApplicationLogsPage /></MemoryRouter>);
    expect(await screen.findByText('No warning or error has been logged since the API started.')).toBeTruthy();
  });

  it('shows an error when the API refuses', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    renderWithClient(<MemoryRouter><ApplicationLogsPage /></MemoryRouter>);
    expect(await screen.findByText("Couldn't load application logs")).toBeTruthy();
  });
});
