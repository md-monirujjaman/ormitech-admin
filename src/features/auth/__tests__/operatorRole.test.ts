import { describe, expect, it } from 'vitest';
import { hasPermission } from '@/lib/permissions';
import { toAdminUser } from '../authApi';

const profile = (roles: string[]) => ({ id: '1', email: 'a@b.co', name: 'A', status: 'active', roles, createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null }) as Parameters<typeof toAdminUser>[0];

describe('how the API roles map onto the panel', () => {
  it('gives an operator the day-to-day panel (ADMIN), without the screens the API keeps for content and super admins', () => {
    const user = toAdminUser(profile(['operator']));
    expect(user.roles).toEqual(['ADMIN']);
    expect(hasPermission(user.permissions, 'organizations.write')).toBe(true);
    expect(hasPermission(user.permissions, 'plans.write')).toBe(true);
    expect(hasPermission(user.permissions, 'docs.read')).toBe(false);
    expect(hasPermission(user.permissions, 'blog.write')).toBe(false);
    expect(hasPermission(user.permissions, 'admin_users.write')).toBe(false);
  });

  it('gives an administrator with no role nothing: the API only lets them manage their own account', () => {
    const user = toAdminUser(profile([]));
    expect(user.roles).toEqual([]);
    expect(user.permissions).toEqual([]);
  });

  it('keeps super admin, content admin and moderator as they were', () => {
    expect(toAdminUser(profile(['super_admin'])).roles).toEqual(['SUPER_ADMIN']);
    expect(hasPermission(toAdminUser(profile(['super_admin'])).permissions, 'docs.write')).toBe(true);
    expect(toAdminUser(profile(['content_admin'])).roles).toEqual(['CONTENT_ADMIN']);
    expect(toAdminUser(profile(['moderator'])).roles).toEqual(['MODERATOR']);
  });
});
