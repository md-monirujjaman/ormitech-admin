import { axiosClient } from '@/api/axiosClient';

/**
 * Everyone with a workspace login, across every organization, from `GET /admin/users`. Read-only: a person's access is changed on their
 * organization's Users tab, where the membership is. Never served from a fixture: a list of people that is not the real list is worse than
 * an error.
 */
export interface PlatformUserMembership {
  organizationId: string;
  organizationName: string;
  role: string;
  status: string;
}

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  status: string;
  lastActiveAt: string | null;
  createdAt: string;
  memberships: PlatformUserMembership[];
}

export interface PlatformUserPage {
  items: PlatformUser[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface PlatformUserQuery {
  search?: string;
  status?: 'active' | 'disabled';
  page: number;
  limit: number;
}

export const platformUsersApi = {
  list: (params: PlatformUserQuery) =>
    axiosClient.get<{ data: PlatformUserPage }>('/admin/users', { params }).then((response) => response.data.data),
};
