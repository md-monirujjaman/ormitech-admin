import {
  Activity,
  BarChart3,
  Blocks,
  BrainCircuit,
  Building2,
  Coins,
  Cpu,
  CreditCard,
  Database,
  Flag,
  Gauge,
  Handshake,
  Headset,
  Image,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Newspaper,
  Package,
  Plug,
  ScrollText,
  Settings,
  UserCog,
  Users,
} from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import type { NavItem, NavSection, NavTab } from '@/types/navigation';

/**
 * The sidebar: one entry per area. Pages that belong together are tabs of one entry, shown by `<HubTabs>` above the page. Every tab keeps its own
 * address and its own permission, so an entry is visible to whoever may open at least one of its tabs and leads to the first one they may open.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: ROUTES.dashboard, icon: LayoutDashboard },
      { label: 'Analytics', href: ROUTES.analytics, icon: BarChart3, permission: 'settings.read' },
    ],
  },
  {
    label: 'Customers',
    items: [
      {
        label: 'Organizations',
        icon: Building2,
        tabs: [
          { label: 'Organizations', href: ROUTES.organizations, permission: 'organizations.read' },
          { label: 'Deletions', href: ROUTES.workspaceDeletions, permission: 'security.read' },
        ],
      },
      { label: 'Users', href: ROUTES.users, icon: Users, permission: 'users.read' },
      {
        label: 'Tenant Activity',
        icon: MessageSquare,
        tabs: [
          { label: 'Conversations', href: ROUTES.conversations, permission: 'conversations.read' },
          { label: 'Orders', href: ROUTES.orders, permission: 'conversations.read' },
          { label: 'Leads', href: ROUTES.leads, permission: 'leads.read' },
        ],
      },
      {
        label: 'Support Desk',
        icon: Headset,
        tabs: [
          { label: 'Desk', href: ROUTES.fastSupport, permission: 'fastsupport.use' },
          { label: 'Escalations', href: ROUTES.escalations, permission: 'settings.read' },
          { label: 'Moderators', href: ROUTES.fastSupportModerators, permission: 'fastsupport.moderators' },
          { label: 'SLA', href: ROUTES.sla, permission: 'settings.read' },
        ],
      },
    ],
  },
  {
    label: 'Product',
    items: [
      {
        label: 'Plans & Pricing',
        icon: Package,
        tabs: [
          { label: 'Plans', href: ROUTES.plans, permission: 'plans.read' },
          { label: 'Features', href: ROUTES.features, permission: 'features.read' },
          { label: 'Channels', href: ROUTES.channels, permission: 'channels.read' },
          { label: 'Add-ons', href: ROUTES.addonCatalog, permission: 'addons.read' },
          { label: 'Requests', href: ROUTES.addonRequests, permission: 'addons.read' },
          { label: 'Coupons', href: ROUTES.coupons, permission: 'settings.read' },
          { label: 'Pricing Preview', href: ROUTES.pricing, permission: 'pricing.read' },
        ],
      },
      { label: 'Feature Flags', href: ROUTES.featureFlags, icon: Flag, permission: 'feature_flags.read' },
      { label: 'Growth & Referrals', href: ROUTES.affiliates, icon: Handshake, permission: 'settings.read' },
    ],
  },
  {
    label: 'Finance',
    items: [
      {
        label: 'Billing',
        icon: CreditCard,
        tabs: [
          { label: 'Overview', href: ROUTES.billing, permission: 'billing.read' },
          { label: 'New Purchases', href: ROUTES.newPurchases, permission: 'billing.read' },
          { label: 'Renewals', href: ROUTES.renewals, permission: 'billing.read' },
          { label: 'Subscriptions', href: ROUTES.subscriptions, permission: 'subscriptions.read' },
          { label: 'Payments', href: ROUTES.payments, permission: 'payments.read' },
          { label: 'Refunds', href: ROUTES.refunds, permission: 'payments.write' },
          { label: 'Invoices', href: ROUTES.invoices, permission: 'invoices.read' },
          { label: 'Credit Packs', href: ROUTES.creditPacks, permission: 'settings.read' },
          { label: 'Settings', href: ROUTES.taxCurrency, permission: 'settings.read' },
        ],
      },
      // Accounts, Ledger, Budgets, Settings and Limits are tabs inside the page: they share its unsaved-changes guard.
      { label: 'Credits', href: ROUTES.aiCreditSystem, icon: Coins, permission: 'ai_credits.read' },
      {
        label: 'Usage & Costs',
        icon: Gauge,
        tabs: [
          { label: 'AI', href: ROUTES.aiUsageCosts, permission: 'ai_credits.read' },
          { label: 'Requests', href: ROUTES.aiLogs, permission: 'ai_credits.read' },
          { label: 'Messages', href: ROUTES.usageMessages, permission: 'usage.read' },
          { label: 'Storage', href: ROUTES.storage, permission: 'storage.read' },
          { label: 'Credits', href: ROUTES.usageCredits, permission: 'ai_credits.read' },
          { label: 'Organizations', href: ROUTES.usage, permission: 'usage.read' },
        ],
      },
    ],
  },
  {
    label: 'AI & Content',
    items: [
      {
        label: 'AI',
        icon: BrainCircuit,
        tabs: [
          { label: 'Gateway', href: ROUTES.aiProviders, permission: 'ai_providers.read' },
          { label: 'Routing', href: ROUTES.aiRouting, permission: 'ai_providers.read' },
          { label: 'Instructions', href: ROUTES.aiInstructions, permission: 'ai_providers.read' },
          { label: 'Dashboard Agent', href: ROUTES.dashboardAgent, permission: 'ai_providers.read' },
          { label: 'Configuration', href: ROUTES.ai, permission: 'ai.read' },
        ],
      },
      {
        label: 'Content',
        icon: Newspaper,
        tabs: [
          { label: 'Blog', href: ROUTES.blog, permission: 'blog.read' },
          { label: 'Docs', href: ROUTES.docs, permission: 'docs.read' },
          { label: 'Tutorials', href: ROUTES.tutorials, permission: 'tutorials.read' },
          { label: 'Product Updates', href: ROUTES.productUpdates, permission: 'productupdates.read' },
          { label: 'Website', href: ROUTES.siteLogos, permission: 'blog.read' },
        ],
      },
      {
        label: 'Messaging',
        icon: Megaphone,
        tabs: [
          { label: 'Announcements', href: ROUTES.announcements, permission: 'announcements.read' },
          { label: 'Newsletter', href: ROUTES.newsletter, permission: 'blog.read' },
          { label: 'Templates', href: ROUTES.email, permission: 'email.read' },
          { label: 'Delivery', href: ROUTES.emailDelivery, permission: 'email.read' },
        ],
      },
    ],
  },
  {
    label: 'Platform',
    items: [
      {
        label: 'System Health',
        icon: Activity,
        tabs: [
          { label: 'Health', href: ROUTES.systemHealth, permission: 'system.read' },
          { label: 'Maintenance', href: ROUTES.maintenanceMode, permission: 'settings.read' },
        ],
      },
      {
        label: 'Observability',
        icon: Cpu,
        tabs: [
          { label: 'API', href: ROUTES.apiMonitoring, permission: 'api.read' },
          { label: 'Webhooks', href: ROUTES.webhookMonitoring, permission: 'webhooks.read' },
          { label: 'App Logs', href: ROUTES.applicationLogs, permission: 'api.read' },
          { label: 'Channel Health', href: ROUTES.channelHealth, permission: 'api.read' },
        ],
      },
      { label: 'Database & Backups', href: ROUTES.databaseBackups, icon: Database, permission: 'settings.read' },
      {
        label: 'Integrations & Providers',
        icon: Blocks,
        tabs: [
          { label: 'Integrations', href: ROUTES.integrations, permission: 'api.read' },
          { label: 'Providers', href: ROUTES.providers, permission: 'email.read' },
        ],
      },
      { label: 'Media & Storage', href: ROUTES.media, icon: Image, permission: 'storage.read' },
    ],
  },
  {
    label: 'Security & Access',
    items: [
      {
        label: 'Admin Access',
        icon: UserCog,
        tabs: [
          { label: 'Admins', href: ROUTES.adminUsers, permission: 'admin_users.read' },
          { label: 'Roles', href: ROUTES.roles, permission: 'roles.read' },
          { label: 'Sessions', href: ROUTES.adminSessions, permission: 'admin_users.read' },
          { label: 'History', href: ROUTES.loginHistory, permission: 'security.read' },
        ],
      },
      { label: 'Audit Logs', href: ROUTES.auditLogs, icon: ScrollText, permission: 'audit.read' },
      { label: 'Platform API Keys', href: ROUTES.platformApiKeys, icon: Plug, permission: 'api.read' },
    ],
  },
  {
    label: 'Settings',
    items: [
      {
        label: 'Settings',
        icon: Settings,
        tabs: [
          { label: 'General', href: ROUTES.generalSettings, permission: 'settings.read' },
          { label: 'Branding', href: ROUTES.branding, permission: 'settings.read' },
          { label: 'Regional', href: ROUTES.localization, permission: 'settings.read' },
          { label: 'System', href: ROUTES.systemConfiguration, permission: 'settings.read' },
        ],
      },
    ],
  },
];

/** Every page a sidebar entry leads to: the entry itself, or each of its tabs. */
export const navDestinations = (item: NavItem): NavTab[] => item.tabs ?? [{ label: item.label, href: item.href, permission: item.permission }];

const under = (pathname: string, href: string): boolean => pathname === href || pathname.startsWith(`${href}/`);

/** The sidebar entry and tab a path belongs to. Detail pages belong to their list, and the longest address wins: /ai/routing is not /ai. */
export function findNavMatch(pathname: string): { section: NavSection; item: NavItem; tab: NavTab } | null {
  let best: { section: NavSection; item: NavItem; tab: NavTab } | null = null;
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      for (const tab of navDestinations(item)) {
        if (under(pathname, tab.href) && (!best || tab.href.length > best.tab.href.length)) best = { section, item, tab };
      }
    }
  }
  return best;
}

/** The title and breadcrumb of the current page for the topbar, from the same data the sidebar renders. */
export function findNavMeta(pathname: string): { title: string; section: string | null } {
  // Reached from the profile menu, so it has no sidebar entry.
  if (pathname === ROUTES.twoFactor) return { title: 'Two-Factor Authentication', section: null };
  const match = findNavMatch(pathname);
  if (!match) return { title: 'OrmiTech Admin', section: null };
  if (match.item.tabs) return { title: match.tab.label, section: match.item.label };
  return { title: match.item.label, section: match.section.label === 'Overview' ? null : match.section.label };
}
