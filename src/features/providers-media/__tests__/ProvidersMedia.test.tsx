import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import MediaLibraryPage from '../pages/MediaLibraryPage';
import SmtpProvidersPage from '../pages/SmtpProvidersPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => true }) }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'delete', Mock>;
const ok = <T,>(data: T) => ({ data: { data } });
const mount = (ui: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

const email = {
  configured: true, host: 'smtp.example.test', port: 465, security: 'SSL/TLS (implicit)', username: 'no…@example.test', passwordSet: true,
  sender: 'no-reply@example.test', senderName: 'OrmiTech', replyTo: 'support@example.test',
  deliveries: { last24h: { sent: 5, failed: 1, queued: 0 }, last7d: { sent: 20, failed: 2, queued: 0 }, lastFailure: null },
};
const item = { id: 'f1', organizationId: 'o1', organizationName: 'Acme', name: 'banner.png', mimeType: 'image/png', kind: 'image', category: 'business_asset', sizeBytes: 2048, status: 'ready', scanStatus: 'clean', createdAt: '2026-12-01T10:00:00Z', previewable: false };
const detail = (over: object = {}) => ({ ...item, storage: { provider: 'r2', path: 'org/o1/banner.png' }, references: [], canDelete: true, ...over });

describe('SMTP & Providers page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.get.mockImplementation((url: string) => {
      if (url === '/admin/providers/email') return Promise.resolve(ok(email));
      if (url === '/admin/ai/gateway') return Promise.resolve(ok({ configured: true, baseUrl: 'https://openrouter.ai/api/v1', keyMask: '••••ZZ99', providerId: null }));
      return Promise.resolve(ok({ r2Configured: true }));
    });
  });

  it('shows the password only as set and never a secret', async () => {
    mount(<SmtpProvidersPage />);
    expect(await screen.findByText('smtp.example.test')).toBeTruthy();
    expect(screen.getByText('Set')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/hunter2|secret/i);
  });

  it('checks the connection with an empty POST and explains a refusal in words', async () => {
    http.post.mockResolvedValue(ok({ ok: false, code: 'auth' }));
    mount(<SmtpProvidersPage />);
    await screen.findByText('smtp.example.test');
    await userEvent.click(screen.getAllByRole('button', { name: 'Check connection' })[0]!);
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/admin/providers/email/verify'));
    expect(await screen.findByText(/refused the login/)).toBeTruthy();
  });
});

describe('Media Library page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.get.mockImplementation((url: string) => (url === '/admin/media' ? Promise.resolve(ok({ items: [item], total: 1, page: 1, limit: 25 })) : Promise.resolve(ok(detail()))));
  });

  it('lists files and sends the search as a query', async () => {
    mount(<MediaLibraryPage />);
    expect(await screen.findByText('banner.png')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Search by name'), 'ban');
    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/admin/media', { params: expect.objectContaining({ search: 'ban' }) }));
  });

  it('deletes an unused file only after its name is typed', async () => {
    http.delete.mockResolvedValue(ok({ deleted: true }));
    mount(<MediaLibraryPage />);
    await userEvent.click(await screen.findByText('banner.png'));
    const button = await screen.findByRole('button', { name: 'Delete file' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    await userEvent.type(screen.getByLabelText('Type the file name to confirm'), 'banner.png');
    await userEvent.click(button);
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/admin/media/f1', { data: { confirmName: 'banner.png' } }));
  });

  it('lists what uses a file and offers no delete', async () => {
    http.get.mockImplementation((url: string) =>
      url === '/admin/media' ? Promise.resolve(ok({ items: [item], total: 1, page: 1, limit: 25 })) : Promise.resolve(ok(detail({ references: [{ type: 'Product image', label: 'Creatine' }], canDelete: false }))),
    );
    mount(<MediaLibraryPage />);
    await userEvent.click(await screen.findByText('banner.png'));
    expect(await screen.findByText('Product image: Creatine')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete file' })).toBeNull();
    expect(screen.getByText(/cannot be deleted from here/)).toBeTruthy();
  });
});
