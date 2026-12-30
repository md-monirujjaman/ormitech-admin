import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HubTabs } from '@/components/navigation/HubTabs';
import { NavSection } from '@/components/navigation/NavSection';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NAV_SECTIONS, navDestinations } from '@/lib/navigation';
import { ROLE_DEFINITIONS, resolvePermissions } from '@/lib/permissions';
import { AppRoutes } from '@/routes/AppRoutes';
import { useAuthStore } from '@/store/authStore';
import type { Permission, RoleName } from '@/types/auth';

vi.mock('@/api/axiosClient', async (original) => {
  const never = () => new Promise(() => undefined);
  return { ...(await original<typeof import('@/api/axiosClient')>()), axiosClient: { get: never, post: never, put: never, patch: never, delete: never } };
});
// The layout is replaced by the outlet, so a test sees only where a route ended up and the page it rendered.
vi.mock('@/components/layout/AdminLayout', () => ({ AdminLayout: () => <Outlet /> }));

/** The sidebar as it was: label, address, where that page is now, and the permission it needed. */
const BEFORE: Array<[label: string, oldPath: string, newPath: string, permission: Permission | undefined]> = [
  ['Dashboard', '/dashboard', '/dashboard', undefined],
  ['Analytics & Reports', '/analytics', '/analytics', 'settings.read'],
  ['Organizations', '/organizations', '/organizations', 'organizations.read'],
  ['Workspace deletions', '/workspace-deletions', '/organizations/deletions', 'security.read'],
  ['Users', '/users', '/users', 'users.read'],
  ['Conversations', '/conversations', '/tenant-activity/conversations', 'conversations.read'],
  ['Orders', '/orders', '/tenant-activity/orders', 'conversations.read'],
  ['Leads', '/leads', '/tenant-activity/leads', 'leads.read'],
  ['Plans', '/plans', '/plans', 'plans.read'],
  ['Features & Limits', '/features', '/plans/features', 'features.read'],
  ['Feature Flags', '/flags', '/flags', 'feature_flags.read'],
  ['Add-ons', '/admin/addon-catalog', '/plans/add-ons', 'addons.read'],
  ['Add-on requests', '/admin/addon-requests', '/plans/requests', 'addons.read'],
  ['Channels', '/channels', '/plans/channels', 'channels.read'],
  ['AI Configuration', '/ai', '/ai', 'ai.read'],
  ['AI Gateway & Models', '/ai/providers', '/ai/providers', 'ai_providers.read'],
  ['Dashboard Agent', '/ai/dashboard-agent', '/ai/dashboard-agent', 'ai_providers.read'],
  ['Credit System', '/ai/credit-system', '/credits', 'ai_credits.read'],
  ['AI Usage & Costs', '/ai/usage-costs', '/usage-costs/ai', 'ai_credits.read'],
  ['AI Logs', '/ai/logs', '/usage-costs/requests', 'ai_credits.read'],
  ['Billing Overview', '/billing', '/billing', 'billing.read'],
  ['Subscriptions', '/subscriptions', '/billing/subscriptions', 'subscriptions.read'],
  ['Payments', '/payments', '/billing/payments', 'payments.read'],
  ['Invoices', '/invoices', '/billing/invoices', 'invoices.read'],
  ['Refunds', '/refunds', '/billing/refunds', 'payments.write'],
  ['Credit packs', '/credit-packs', '/billing/credit-packs', 'settings.read'],
  ['Coupons & Promos', '/coupons', '/plans/coupons', 'settings.read'],
  ['Affiliate & Referrals', '/affiliates', '/affiliates', 'settings.read'],
  ['Usage', '/usage', '/usage-costs/organizations', 'usage.read'],
  ['Storage', '/storage', '/usage-costs/storage', 'storage.read'],
  ['Tax & Currency', '/tax-currency', '/billing/settings', 'settings.read'],
  ['Documentation', '/docs', '/content/docs', 'docs.read'],
  ['Blog', '/blog', '/content/blog', 'blog.read'],
  ['Trusted-by Logos', '/site-logos', '/content/website', 'blog.read'],
  ['Newsletter', '/newsletter', '/messaging/newsletter', 'blog.read'],
  ['Pricing Page', '/pricing', '/plans/pricing', 'pricing.read'],
  ['Announcements', '/announcements', '/messaging/announcements', 'announcements.read'],
  ['Product Updates', '/product-updates', '/content/product-updates', 'productupdates.read'],
  ['Tutorials', '/tutorials', '/content/tutorials', 'tutorials.read'],
  ['Media Library', '/media-library', '/media-library', 'storage.read'],
  ['System Health', '/system-health', '/system-health', 'system.read'],
  ['API Monitoring', '/api-monitoring', '/observability/api', 'api.read'],
  ['Database & Backups', '/database-backups', '/database-backups', 'settings.read'],
  ['Inbound Webhooks', '/webhook-monitoring', '/observability/webhooks', 'webhooks.read'],
  ['Application Logs', '/application-logs', '/observability/app-logs', 'api.read'],
  ['Maintenance Mode', '/maintenance', '/system-health/maintenance', 'settings.read'],
  ['Admin Users', '/admin-users', '/admin-users', 'admin_users.read'],
  ['Roles & Permissions', '/roles', '/admin-users/roles', 'roles.read'],
  ['Audit Logs', '/audit-logs', '/audit-logs', 'audit.read'],
  ['Sessions & Login History', '/login-history', '/admin-users/history', 'security.read'],
  ['Two-Factor Authentication', '/two-factor', '/two-factor', 'security.read'],
  ['Platform API Keys', '/platform-api-keys', '/platform-api-keys', 'api.read'],
  ['Support Desk', '/fast-support', '/fast-support', 'fastsupport.use'],
  ['Moderators', '/fast-support/moderators', '/fast-support/moderators', 'fastsupport.moderators'],
  ['SLA Management', '/sla-management', '/fast-support/sla', 'settings.read'],
  ['Escalations', '/escalations', '/fast-support/escalations', 'settings.read'],
  ['Email & Delivery', '/email', '/messaging/templates', 'email.read'],
  ['SMTP & Providers', '/smtp-providers', '/integrations-overview/providers', 'email.read'],
  ['General Settings', '/settings/general', '/settings/general', 'settings.read'],
  ['Branding & White-label', '/branding', '/settings/branding', 'settings.read'],
  ['Localization', '/localization', '/settings/regional', 'settings.read'],
  ['Integrations', '/integrations-overview', '/integrations-overview', 'api.read'],
  ['System Configuration', '/settings/system', '/settings/system', 'settings.read'],
];

let at = '';
function Probe() {
  const { pathname, search, hash } = useLocation();
  at = `${pathname}${search}${hash}`;
  return null;
}

function signIn(roles: RoleName[], permissions = resolvePermissions(roles)) {
  useAuthStore.setState({ isAuthenticated: true, hasHydrated: true, admin: { id: 'a1', name: 'Test Admin', email: 'a@example.com', roles, permissions } as never });
}

function open(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[path]}>
          <Probe />
          <AppRoutes />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

const renderNav = (path: string) =>
  render(
    <TooltipProvider>
      <MemoryRouter initialEntries={[path]}>
        <aside>
          {NAV_SECTIONS.map((section) => (
            <NavSection key={section.label} section={section} />
          ))}
        </aside>
        <HubTabs />
      </MemoryRouter>
    </TooltipProvider>,
  );

beforeEach(() => signIn(['SUPER_ADMIN']));

describe('the consolidated sidebar', () => {
  it('has the 24 agreed entries, in order', () => {
    expect(NAV_SECTIONS.flatMap((section) => section.items.map((item) => item.label))).toEqual([
      'Dashboard', 'Analytics', 'Organizations', 'Users', 'Tenant Activity', 'Support Desk', 'Plans & Pricing', 'Feature Flags',
      'Growth & Referrals', 'Billing', 'Credits', 'Usage & Costs', 'AI', 'Content', 'Messaging', 'System Health', 'Observability',
      'Database & Backups', 'Integrations & Providers', 'Media & Storage', 'Admin Access', 'Audit Logs', 'Platform API Keys', 'Settings',
    ]);
  });

  it('still leads every role to exactly the pages it could reach before', () => {
    expect(BEFORE).toHaveLength(63);
    const pages = NAV_SECTIONS.flatMap((section) => section.items).flatMap(navDestinations);
    const added = ['/billing/new-purchases', '/billing/renewals', '/ai/routing', '/ai/instructions', '/usage-costs/messages', '/usage-costs/credits', '/messaging/delivery', '/observability/channel-health', '/admin-users/sessions'];
    for (const role of ROLE_DEFINITIONS) {
      const may = (permission?: Permission) => !permission || role.permissions.includes(permission);
      const before = BEFORE.filter(([label, , , permission]) => label !== 'Two-Factor Authentication' && may(permission)).map(([, , path]) => path);
      const now = pages.filter((page) => may(page.permission) && !added.includes(page.href)).map((page) => page.href);
      expect(now.sort(), role.name).toEqual(before.sort());
    }
  });

  it('leads a role without the first tab to the first tab it may open, and shows it only its own tabs', () => {
    signIn(['CONTENT_ADMIN']);
    renderNav('/plans/features');
    expect(screen.getByRole('link', { name: 'Plans & Pricing' }).getAttribute('href')).toBe('/plans/features');
    const tabs = screen.getByRole('navigation', { name: 'Plans & Pricing pages' });
    expect([...tabs.querySelectorAll('a')].map((link) => link.textContent)).toEqual(['Features', 'Pricing Preview']);
    expect(tabs.querySelector('[aria-current="page"]')?.textContent).toBe('Features');
  });

  it('shows no tab bar on a detail page, and none to a moderator, who has the desk only', () => {
    renderNav('/tenant-activity/conversations/org/conv');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('link', { name: 'Tenant Activity' }).getAttribute('aria-current')).toBe('page');
    cleanup();
    signIn(['MODERATOR']);
    renderNav('/fast-support');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Support Desk']);
  });
});

describe('addresses from before', () => {
  it.each(BEFORE)('%s: %s opens %s', async (_label, oldPath, newPath) => {
    open(oldPath);
    await waitFor(() => expect(at).toBe(newPath));
    expect(screen.queryByText('Page not found')).toBeNull();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
  });

  // The two-factor page never had a permission of its own: every administrator manages their own sign-in.
  it.each(BEFORE.filter(([, path, , permission]) => permission && path !== '/two-factor'))('%s: %s is still refused without its permission', async (_label, oldPath, _newPath, permission) => {
    signIn(['SUPER_ADMIN'], resolvePermissions(['SUPER_ADMIN']).filter((granted) => granted !== permission));
    open(oldPath);
    await waitFor(() => expect(at).toBe('/dashboard'));
  });

  it.each([
    ['/conversations/org-1/conv-1', '/tenant-activity/conversations/org-1/conv-1'],
    ['/leads/org-1/lead-1', '/tenant-activity/leads/org-1/lead-1'],
    ['/blog/42', '/content/blog/42'],
    ['/email/templates/auth.password_reset', '/messaging/templates/auth.password_reset'],
    ['/email?tab=delivery', '/messaging/delivery'],
    ['/ai/logs?organizationId=o1&status=failed#top', '/usage-costs/requests?organizationId=o1&status=failed#top'],
    ['/soon/delivery-logs', '/messaging/delivery'],
    ['/organizations/org-1', '/organizations/org-1'],
    ['/fast-support/session-1', '/fast-support/session-1'],
  ])('keeps the rest of the address: %s', async (from, to) => {
    open(from);
    await waitFor(() => expect(at).toBe(to));
    expect(screen.queryByText('Page not found')).toBeNull();
  });
});
