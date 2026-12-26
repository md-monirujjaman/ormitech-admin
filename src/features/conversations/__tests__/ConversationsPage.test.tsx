import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import ConversationsPage from '../pages/ConversationsPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('react-router-dom', async (original) => ({ ...(await original<object>()), useNavigate: () => vi.fn() }));
vi.mock('@/features/organizations/hooks', () => ({ useOrganizations: () => ({ data: { items: [{ id: 'o1', name: 'Empty Shop' }] }, isLoading: false }) }));

describe('the conversations page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens on every organization and names whose conversation each one is', async () => {
    (axiosClient.get as Mock).mockResolvedValue({
      data: {
        data: {
          items: [{ id: 'c1', organizationId: 'o2', organizationName: 'Busy Shop', customerName: 'Rina', customerEmail: null, channel: 'facebook', channelName: null, status: 'open', mode: 'ai', lastMessagePreview: 'Hi', lastMessageAt: null, assignedAgentName: null }],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        },
      },
    });
    renderWithClient(<ConversationsPage />);
    expect(await screen.findByText('Rina')).toBeTruthy();
    expect(screen.getByText('Busy Shop')).toBeTruthy();
    expect((axiosClient.get as Mock).mock.calls.map((call) => call[0])).toEqual(['/admin/conversations']);
  });
});
