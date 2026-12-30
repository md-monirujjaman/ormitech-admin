/** The only place in the app that reads `import.meta.env` — every Vite env var is public, never a secret. */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000',
  clientUrl: import.meta.env.VITE_CLIENT_URL ?? 'https://app.ormitechit.com',
  docsUrl: import.meta.env.VITE_DOCS_URL ?? 'https://docs.ormitechit.com',
  webUrl: import.meta.env.VITE_WEB_URL ?? 'https://www.ormitechit.com',
  /** Cloudflare Turnstile site key (public by design). Required: sign-in stays disabled without it. */
  turnstileSiteKey: (import.meta.env.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY as string | undefined) ?? '',
} as const;

/**
 * Which `AdminDataSource` backs every admin screen: `mock` (in-memory fixtures, the default while
 * ormitech-api's admin endpoints don't exist) or `api` (real HTTP). See `src/api/dataSource.ts`.
 */
export const adminDataSourceMode = (import.meta.env.VITE_ADMIN_DATA_SOURCE ?? 'mock') as 'mock' | 'api';

export const APP_NAME = 'OrmiTech Admin';

/** Centralized route paths — the sidebar config and <AppRoutes> both read from here so they can't drift apart. */
export const ROUTES = {
  login: '/login',
  forgotPassword: '/forgot-password',
  dashboard: '/dashboard',
  /** The signed-in administrator's own account: name, and the password change. */
  profile: '/profile',
  twoFactor: '/two-factor',

  organizations: '/organizations',
  users: '/users',
  conversations: '/tenant-activity/conversations',
  orders: '/tenant-activity/orders',
  leads: '/tenant-activity/leads',

  plans: '/plans',
  /** What a user can have on top of their plan, and the requests customers send for it. */
  addonCatalog: '/plans/add-ons',
  addonRequests: '/plans/requests',
  features: '/plans/features',
  ai: '/ai',
  /** AI providers, their keys, the model catalogue, prices and which plans may use each model. */
  aiProviders: '/ai/providers',
  aiRouting: '/ai/routing',
  aiInstructions: '/ai/instructions',
  /** The credit system: financial settings, pilot allowlist, workspace limits, dashboard and operations. */
  aiCreditSystem: '/credits',
  /** The client dashboard's AI Agent: its models and the answers that got a thumbs down. */
  dashboardAgent: '/ai/dashboard-agent',
  /** Platform-wide AI usage and the cost the provider reported, and every request and failed call. */
  aiUsageCosts: '/usage-costs/ai',
  aiLogs: '/usage-costs/requests',
  /** Message quotas per workspace, and what credits were charged platform-wide. */
  usageMessages: '/usage-costs/messages',
  usageCredits: '/usage-costs/credits',
  channels: '/plans/channels',

  billing: '/billing',
  subscriptions: '/billing/subscriptions',
  payments: '/billing/payments',
  /** Money returned to customers outside OrmiTech, written down. */
  newPurchases: '/billing/new-purchases',
  renewals: '/billing/renewals',
  refunds: '/billing/refunds',
  invoices: '/billing/invoices',
  usage: '/usage-costs/organizations',
  /** What a new invoice is pre-filled with, and the currencies and tax rates billing already uses. */
  taxCurrency: '/billing/settings',
  storage: '/usage-costs/storage',

  docs: '/content/docs',
  blog: '/content/blog',
  siteLogos: '/content/website',
  newsletter: '/messaging/newsletter',
  pricing: '/plans/pricing',
  announcements: '/messaging/announcements',
  productUpdates: '/content/product-updates',
  tutorials: '/content/tutorials',

  /** Outside services status, and the platform-wide stored files. */
  providers: '/integrations-overview/providers',
  media: '/media-library',
  /** Platform look and the offered languages. */
  branding: '/settings/branding',
  localization: '/settings/regional',
  /** Platform coupons and the affiliate programme. */
  coupons: '/plans/coupons',
  /** The credit packs clients can buy, and their orders. */
  creditPacks: '/billing/credit-packs',
  affiliates: '/affiliates',
  /** Keys for outside systems, and the read-only integrations overview. */
  platformApiKeys: '/platform-api-keys',
  integrations: '/integrations-overview',
  /** Support SLA targets and the escalation rules (Fast Support). */
  sla: '/fast-support/sla',
  escalations: '/fast-support/escalations',
  analytics: '/analytics',
  /** The latest warnings and errors of the API, from memory. */
  applicationLogs: '/observability/app-logs',
  systemHealth: '/system-health',
  /** How the API itself behaves: request volume, status codes, errors and latency per route. */
  apiMonitoring: '/observability/api',
  /** What Meta has delivered to the webhook, and what became of each event. */
  webhookMonitoring: '/observability/webhooks',
  /** How many customer channels of each kind are connected, failing or waiting. */
  channelHealth: '/observability/channel-health',

  adminUsers: '/admin-users',
  adminSessions: '/admin-users/sessions',
  roles: '/admin-users/roles',
  auditLogs: '/audit-logs',
  /** Every attempt to sign in to the panel, and what came of it. */
  loginHistory: '/admin-users/history',
  /** Workspaces waiting out their 30-day deletion period, failed purges, and what has been erased. */
  workspaceDeletions: '/organizations/deletions',

  email: '/messaging/templates',
  emailDelivery: '/messaging/delivery',
  /** One template's editor: `/messaging/templates/<key>`. */
  emailTemplate: '/messaging/templates',

  fastSupport: '/fast-support',
  fastSupportModerators: '/fast-support/moderators',

  /** Runtime platform settings, switched by an administrator without a deploy. */
  featureFlags: '/flags',
  maintenanceMode: '/system-health/maintenance',
  generalSettings: '/settings/general',
  systemConfiguration: '/settings/system',
  /** The live database, the newest backups in the bucket, and the restore-test log. */
  databaseBackups: '/database-backups',
} as const;

/**
 * Addresses pages had before the sidebar was consolidated, and where each page is now. `<LegacyRedirect>` keeps the rest of the path, the query
 * and the hash, so old bookmarks and links to a detail page or a filtered list still open the same thing.
 */
export const LEGACY_PATHS: Record<string, string> = {
  '/conversations': ROUTES.conversations,
  '/orders': ROUTES.orders,
  '/leads': ROUTES.leads,
  '/admin/addon-catalog': ROUTES.addonCatalog,
  '/admin/addon-requests': ROUTES.addonRequests,
  '/features': ROUTES.features,
  '/channels': ROUTES.channels,
  '/coupons': ROUTES.coupons,
  '/pricing': ROUTES.pricing,
  '/ai/credit-system': ROUTES.aiCreditSystem,
  '/ai/usage-costs': ROUTES.aiUsageCosts,
  '/ai/logs': ROUTES.aiLogs,
  '/storage': ROUTES.storage,
  '/usage': ROUTES.usage,
  '/subscriptions': ROUTES.subscriptions,
  '/payments': ROUTES.payments,
  '/refunds': ROUTES.refunds,
  '/invoices': ROUTES.invoices,
  '/credit-packs': ROUTES.creditPacks,
  '/tax-currency': ROUTES.taxCurrency,
  '/docs': ROUTES.docs,
  '/blog': ROUTES.blog,
  '/site-logos': ROUTES.siteLogos,
  '/product-updates': ROUTES.productUpdates,
  '/tutorials': ROUTES.tutorials,
  '/newsletter': ROUTES.newsletter,
  '/announcements': ROUTES.announcements,
  '/email/templates': ROUTES.emailTemplate,
  '/smtp-providers': ROUTES.providers,
  '/branding': ROUTES.branding,
  '/localization': ROUTES.localization,
  '/sla-management': ROUTES.sla,
  '/escalations': ROUTES.escalations,
  '/application-logs': ROUTES.applicationLogs,
  '/api-monitoring': ROUTES.apiMonitoring,
  '/webhook-monitoring': ROUTES.webhookMonitoring,
  '/roles': ROUTES.roles,
  '/login-history': ROUTES.loginHistory,
  '/workspace-deletions': ROUTES.workspaceDeletions,
  '/maintenance': ROUTES.maintenanceMode,
};
