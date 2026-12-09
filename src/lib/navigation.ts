import {
  Inbox,
  Activity,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Blocks,
  Bot,
  BrainCircuit,
  BookOpen,
  Building2,
  Coins,
  CircleHelp,
  CreditCard,
  Cpu,
  Database,
  Fingerprint,
  Flag,
  Gauge,
  GraduationCap,
  Handshake,
  HardDrive,
  Headset,
  Image,
  KeyRound,
  Laptop,
  Languages,
  LayoutDashboard,
  Mail,
  Megaphone,
  MessageSquare,
  Newspaper,
  Package,
  Palette,
  Percent,
  Plug,
  Puzzle,
  Radio,
  Receipt,
  RotateCcw,
  Scale,
  ScrollText,
  Server,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Target,
  Terminal,
  Ticket,
  Timer,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  Webhook,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import type { NavItem, NavSection } from '@/types/navigation';

/**
 * The sidebar, in eleven sections. An entry built with `soon` has no page yet: it is shown with a "Soon" tag and opens a placeholder, so
 * the whole planned panel is visible. Its address lives under `/soon/` so it can never be mistaken for a real route.
 */
const soon = (label: string, slug: string, icon: LucideIcon): NavItem => ({ label, href: `/soon/${slug}`, icon, badge: 'Soon', soon: true });

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: ROUTES.dashboard, icon: LayoutDashboard },
      { label: 'Analytics & Reports', href: ROUTES.analytics, icon: BarChart3, permission: 'settings.read' },
    ],
  },
  {
    label: 'Customers',
    items: [
      { label: 'Organizations', href: ROUTES.organizations, icon: Building2, permission: 'organizations.read' },
      { label: 'Users', href: ROUTES.users, icon: Users, permission: 'users.read' },
      { label: 'Conversations', href: ROUTES.conversations, icon: MessageSquare, permission: 'conversations.read' },
      { label: 'Orders', href: ROUTES.orders, icon: ShoppingBag, permission: 'conversations.read' },
      { label: 'Leads', href: ROUTES.leads, icon: UserPlus, permission: 'leads.read' },
    ],
  },
  {
    label: 'Product Management',
    items: [
      { label: 'Plans', href: ROUTES.plans, icon: Package, permission: 'plans.read' },
      { label: 'Features & Limits', href: ROUTES.features, icon: Sparkles, permission: 'features.read' },
      { label: 'Feature Flags', href: ROUTES.featureFlags, icon: Flag, permission: 'feature_flags.read' },
      { label: 'Add-ons', href: ROUTES.addonCatalog, icon: Puzzle, permission: 'addons.read' },
      { label: 'Add-on requests', href: ROUTES.addonRequests, icon: Inbox, permission: 'addons.read' },
      { label: 'Channels', href: ROUTES.channels, icon: Radio, permission: 'channels.read' },
    ],
  },
  {
    label: 'AI Management',
    items: [
      { label: 'AI Configuration', href: ROUTES.ai, icon: Bot, permission: 'ai.read' },
      { label: 'AI Gateway & Models', href: ROUTES.aiProviders, icon: BrainCircuit, permission: 'ai_providers.read' },
      { label: 'Dashboard Agent', href: ROUTES.dashboardAgent, icon: Bot, permission: 'ai_providers.read' },
      { label: 'Credit System', href: ROUTES.aiCreditSystem, icon: Coins, permission: 'ai_credits.read' },
      { label: 'AI Usage & Costs', href: ROUTES.aiUsageCosts, icon: Gauge, permission: 'ai_credits.read' },
      { label: 'AI Logs', href: ROUTES.aiLogs, icon: ScrollText, permission: 'ai_credits.read' },
    ],
  },
  {
    label: 'Billing & Finance',
    items: [
      { label: 'Billing Overview', href: ROUTES.billing, icon: TrendingUp, permission: 'billing.read' },
      { label: 'Subscriptions', href: ROUTES.subscriptions, icon: CreditCard, permission: 'subscriptions.read' },
      { label: 'Payments', href: ROUTES.payments, icon: Wallet, permission: 'payments.read' },
      { label: 'Invoices', href: ROUTES.invoices, icon: Receipt, permission: 'invoices.read' },
      { label: 'Refunds', href: ROUTES.refunds, icon: RotateCcw, permission: 'payments.write' },
      { label: 'Coupons & Promos', href: ROUTES.coupons, icon: Ticket, permission: 'settings.read' },
      { label: 'Affiliate & Referrals', href: ROUTES.affiliates, icon: Handshake, permission: 'settings.read' },
      { label: 'Usage', href: ROUTES.usage, icon: Target, permission: 'usage.read' },
      { label: 'Storage', href: ROUTES.storage, icon: HardDrive, permission: 'storage.read' },
      { label: 'Tax & Currency', href: ROUTES.taxCurrency, icon: Percent, permission: 'settings.read' },
    ],
  },
  {
    label: 'Content Management',
    items: [
      { label: 'Documentation', href: ROUTES.docs, icon: BookOpen, permission: 'docs.read' },
      { label: 'Blog', href: ROUTES.blog, icon: Newspaper, permission: 'blog.read' },
      { label: 'Pricing Page', href: ROUTES.pricing, icon: Tag, permission: 'pricing.read' },
      { label: 'Announcements', href: ROUTES.announcements, icon: Megaphone, permission: 'announcements.read' },
      { label: 'Product Updates', href: ROUTES.productUpdates, icon: Sparkles, permission: 'productupdates.read' },
      { label: 'Tutorials', href: ROUTES.tutorials, icon: GraduationCap, permission: 'tutorials.read' },
      soon('FAQ & Help Center', 'faq-help-center', CircleHelp),
      { label: 'Media Library', href: ROUTES.media, icon: Image, permission: 'storage.read' },
    ],
  },
  {
    label: 'Platform & Infrastructure',
    items: [
      // System Health already shows Redis, every queue and the job outbox, so there is no separate "Queues & Background Jobs" entry.
      { label: 'System Health', href: ROUTES.systemHealth, icon: Activity, permission: 'system.read' },
      { label: 'API Monitoring', href: ROUTES.apiMonitoring, icon: Cpu, permission: 'api.read' },
      { label: 'Database & Backups', href: ROUTES.databaseBackups, icon: Database, permission: 'settings.read' },
      { label: 'Inbound Webhooks', href: ROUTES.webhookMonitoring, icon: Webhook, permission: 'webhooks.read' },
      { label: 'Application Logs', href: ROUTES.applicationLogs, icon: Terminal, permission: 'api.read' },
      { label: 'Maintenance Mode', href: ROUTES.maintenanceMode, icon: Wrench, permission: 'settings.read' },
    ],
  },
  {
    label: 'Security & Access',
    items: [
      // Active sessions are a tab on Admin Users; the login history is not recorded yet.
      { label: 'Admin Users', href: ROUTES.adminUsers, icon: UserCog, permission: 'admin_users.read' },
      { label: 'Roles & Permissions', href: ROUTES.roles, icon: KeyRound, permission: 'roles.read' },
      { label: 'Audit Logs', href: ROUTES.auditLogs, icon: ScrollText, permission: 'audit.read' },
      { label: 'Sessions & Login History', href: ROUTES.loginHistory, icon: Laptop, permission: 'security.read' },
      { label: 'Two-Factor Authentication', href: ROUTES.twoFactor, icon: Fingerprint, permission: 'security.read' },
      { label: 'Platform API Keys', href: ROUTES.platformApiKeys, icon: Plug, permission: 'api.read' },
    ],
  },
  {
    label: 'Support Center',
    items: [
      { label: 'Support Desk', href: ROUTES.fastSupport, icon: Headset, permission: 'fastsupport.use' },
      { label: 'Moderators', href: ROUTES.fastSupportModerators, icon: UserCog, permission: 'fastsupport.moderators' },
      { label: 'SLA Management', href: ROUTES.sla, icon: Timer, permission: 'settings.read' },
      { label: 'Escalations', href: ROUTES.escalations, icon: ArrowUpRight, permission: 'settings.read' },
    ],
  },
  {
    label: 'Communication',
    items: [
      { label: 'Email & Delivery', href: ROUTES.email, icon: Mail, permission: 'email.read' },
      soon('Notification Templates', 'notification-templates', BellRing),
      { label: 'SMTP & Providers', href: ROUTES.providers, icon: Server, permission: 'email.read' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'General Settings', href: ROUTES.generalSettings, icon: Settings, permission: 'settings.read' },
      { label: 'Branding & White-label', href: ROUTES.branding, icon: Palette, permission: 'settings.read' },
      { label: 'Localization', href: ROUTES.localization, icon: Languages, permission: 'settings.read' },
      soon('Integrations', 'integrations', Blocks),
      soon('Branding & White-label', 'branding', Palette),
      soon('Localization', 'localization', Languages),
      { label: 'Integrations', href: ROUTES.integrations, icon: Blocks, permission: 'api.read' },
      soon('Legal & Compliance', 'legal-compliance', Scale),
      { label: 'System Configuration', href: ROUTES.systemConfiguration, icon: SlidersHorizontal, permission: 'settings.read' },
    ],
  },
];

/**
 * Looks up the current page's title and section label for the topbar's title/breadcrumb, from the same data the
 * sidebar renders. Nested routes (`/organizations/org_123`) resolve to their parent nav item, so a detail page
 * still shows where it sits.
 */
export function findNavMeta(pathname: string): { title: string; section: string | null } {
  let best: { title: string; section: string | null; length: number } | null = null;
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (!(pathname === item.href || pathname.startsWith(`${item.href}/`))) continue;
      // The most specific item wins: /ai/providers belongs to "AI Gateway & Models", not to /ai.
      if (!best || item.href.length > best.length) best = { title: item.label, section: section.label === 'Overview' ? null : section.label, length: item.href.length };
    }
  }
  return best ? { title: best.title, section: best.section } : { title: 'OrmiTech Admin', section: null };
}

/**
 * Whether another sidebar item lives under this item's path (/ai has /ai/providers). Such an item is highlighted only on
 * its own page, so two entries are never lit at once; every other item still stays lit on its detail pages.
 */
export const hasNestedNavItem = (href: string): boolean => NAV_SECTIONS.some((section) => section.items.some((item) => item.href.startsWith(`${href}/`)));
