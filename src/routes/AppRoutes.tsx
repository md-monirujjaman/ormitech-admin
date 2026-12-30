import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { ComingSoon } from '@/components/ui/ComingSoon';
import { LoadingState } from '@/components/ui/LoadingState';
import AdminForgotPassword from '@/features/auth/pages/AdminForgotPassword';
import AdminLogin from '@/features/auth/pages/AdminLogin';
import { LEGACY_PATHS, ROUTES } from '@/lib/constants';
import { NAV_SECTIONS, navDestinations } from '@/lib/navigation';
import NotFound from '@/pages/NotFound';
import { AdminRoute } from '@/routes/AdminRoute';
import { LegacyEmailRedirect, LegacyRedirect } from '@/routes/LegacyRedirect';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

// Route-level code splitting: the login screen shouldn't pay for Recharts, tables or the entitlement editors.
const Overview = lazy(() => import('@/pages/Overview'));
const ServerHealth = lazy(() => import('@/pages/ServerHealth'));
const UsersPage = lazy(() => import('@/features/platform-users/pages/UsersPage'));
const OrdersPage = lazy(() => import('@/features/platform-orders/pages/OrdersPage'));
const WorkspaceDeletionsPage = lazy(() => import('@/features/workspace-deletions/pages/WorkspaceDeletionsPage'));
const OrganizationsPage = lazy(() => import('@/features/organizations/pages/OrganizationsPage'));
const OrganizationDetailPage = lazy(() => import('@/features/organizations/pages/OrganizationDetailPage'));
const UserPlanPage = lazy(() => import('@/features/platform-users/pages/UserPlanPage'));
const AddonCatalogPage = lazy(() => import('@/features/addons/pages/AddonCatalogPage'));
const AddonRequestsPage = lazy(() => import('@/features/addons/pages/AddonRequestsPage'));
const PlansPage = lazy(() => import('@/features/plans/pages/PlansPage'));
const FeaturesPage = lazy(() => import('@/features/features/pages/FeaturesPage'));
const ChannelsPage = lazy(() => import('@/features/channels/pages/ChannelsPage'));
const AiPage = lazy(() => import('@/features/ai/pages/AiPage'));
const BillingOverviewPage = lazy(() => import('@/features/billing/pages/BillingOverviewPage'));
const SubscriptionsPage = lazy(() => import('@/features/subscriptions/pages/SubscriptionsPage'));
const PaymentsPage = lazy(() => import('@/features/payments/pages/PaymentsPage'));
const InvoicesPage = lazy(() => import('@/features/invoices/pages/InvoicesPage'));
const UsagePage = lazy(() => import('@/features/usage/pages/UsagePage'));
const StoragePage = lazy(() => import('@/features/storage/pages/StoragePage'));
const AdminsPage = lazy(() => import('@/features/admins/pages/AdminsPage'));
const TwoFactorPage = lazy(() => import('@/features/two-factor/pages/TwoFactorPage'));
const ProfilePage = lazy(() => import('@/features/profile/pages/ProfilePage'));
const LeadsPage = lazy(() => import('@/features/leads/pages/LeadsPage'));
const LeadDetailPage = lazy(() => import('@/features/leads/pages/LeadDetailPage'));
const ConversationsPage = lazy(() => import('@/features/conversations/pages/ConversationsPage'));
const ConversationDetailPage = lazy(() => import('@/features/conversations/pages/ConversationDetailPage'));
const AuditLogsPage = lazy(() => import('@/features/audit-logs/pages/AuditLogsPage'));
const AnnouncementsPage = lazy(() => import('@/features/announcements/pages/AnnouncementsPage'));
const DashboardAgentPage = lazy(() => import('@/features/dashboard-agent/pages/DashboardAgentPage'));
const ProductUpdatesPage = lazy(() => import('@/features/product-updates/pages/ProductUpdatesPage'));
const TutorialsPage = lazy(() => import('@/features/tutorials/pages/TutorialsPage'));
const SupportDeskPage = lazy(() => import('@/features/fast-support/pages/SupportDeskPage'));
const SupportSessionPage = lazy(() => import('@/features/fast-support/pages/SupportSessionPage'));
const ModeratorsPage = lazy(() => import('@/features/fast-support/pages/ModeratorsPage'));
const PricingPage = lazy(() => import('@/features/pricing/pages/PricingPage'));
const DocsPage = lazy(() => import('@/features/docs/pages/DocsPage'));
const BlogPage = lazy(() => import('@/features/blog/pages/BlogPage'));
const SiteLogosPage = lazy(() => import('@/features/site-logos/SiteLogosPage'));
const NewsletterPage = lazy(() => import('@/features/newsletter/NewsletterPage'));
const AiProvidersPage = lazy(() => import('@/features/ai-catalog/pages/AiProvidersPage'));
const CreditUsagePage = lazy(() => import('@/features/credit-system/pages/CreditUsagePage'));
const CreditSystemPage = lazy(() => import('@/features/credit-system/pages/CreditSystemPage'));
const BlogEditorPage = lazy(() => import('@/features/blog/pages/BlogEditorPage'));
const RolesPage = lazy(() => import('@/features/roles/pages/RolesPage'));
const EmailPage = lazy(() => import('@/features/email/pages/EmailPage'));
const FeatureFlagsPage = lazy(() => import('@/features/platform-settings/pages/FeatureFlagsPage'));
const MaintenancePage = lazy(() => import('@/features/platform-settings/pages/MaintenancePage'));
const GeneralSettingsPage = lazy(() => import('@/features/platform-settings/pages/GeneralSettingsPage'));
const SystemConfigurationPage = lazy(() => import('@/features/platform-settings/pages/SystemConfigurationPage'));
const DatabaseBackupsPage = lazy(() => import('@/features/database-backups/pages/DatabaseBackupsPage'));
const MediaLibraryPage = lazy(() => import('@/features/providers-media/pages/MediaLibraryPage'));
const SmtpProvidersPage = lazy(() => import('@/features/providers-media/pages/SmtpProvidersPage'));
const LocalizationPage = lazy(() => import('@/features/branding/pages/LocalizationPage'));
const BrandingPage = lazy(() => import('@/features/branding/pages/BrandingPage'));
const AffiliatesPage = lazy(() => import('@/features/promotions/pages/AffiliatesPage'));
const CreditPacksPage = lazy(() => import('@/features/credit-packs/pages/CreditPacksPage'));
const CouponsPage = lazy(() => import('@/features/promotions/pages/CouponsPage'));
const IntegrationsPage = lazy(() => import('@/features/platform-api-keys/pages/IntegrationsPage'));
const PlatformApiKeysPage = lazy(() => import('@/features/platform-api-keys/pages/PlatformApiKeysPage'));
const EscalationsPage = lazy(() => import('@/features/sla/pages/EscalationsPage'));
const SlaPage = lazy(() => import('@/features/sla/pages/SlaPage'));
const ApplicationLogsPage = lazy(() => import('@/features/application-logs/pages/ApplicationLogsPage'));
const AnalyticsPage = lazy(() => import('@/features/analytics/pages/AnalyticsPage'));
const UsageCostsPage = lazy(() => import('@/features/ai-observability/pages/UsageCostsPage'));
const AiLogsPage = lazy(() => import('@/features/ai-observability/pages/AiLogsPage'));
const LoginHistoryPage = lazy(() => import('@/features/login-history/pages/LoginHistoryPage'));
const ApiMonitoringPage = lazy(() => import('@/features/api-monitoring/pages/ApiMonitoringPage'));
const WebhookMonitoringPage = lazy(() => import('@/features/webhook-monitoring/pages/WebhookMonitoringPage'));
const TaxCurrencyPage = lazy(() => import('@/features/tax-currency/pages/TaxCurrencyPage'));
const PlanPurchasesPage = lazy(() => import('@/features/plan-purchases/pages/PlanPurchasesPage'));
const RefundsPage = lazy(() => import('@/features/refunds/pages/RefundsPage'));
const EmailTemplatePage = lazy(() => import('@/features/email/pages/EmailTemplatePage'));

/** Routes with a real page — everything else in NAV_SECTIONS renders <ComingSoon> instead. */
const IMPLEMENTED_ROUTES = new Set<string>([
  ROUTES.dashboard,
  ROUTES.systemHealth,
  ROUTES.organizations,
  ROUTES.users,
  ROUTES.orders,
  ROUTES.plans,
  ROUTES.addonCatalog,
  ROUTES.addonRequests,
  ROUTES.features,
  ROUTES.channels,
  ROUTES.ai,
  ROUTES.aiProviders,
  ROUTES.aiCreditSystem,
  ROUTES.billing,
  ROUTES.subscriptions,
  ROUTES.payments,
  ROUTES.invoices,
  ROUTES.usage,
  ROUTES.storage,
  ROUTES.adminUsers,
  ROUTES.leads,
  ROUTES.conversations,
  ROUTES.auditLogs,
  ROUTES.roles,
  ROUTES.docs,
  ROUTES.blog,
  ROUTES.siteLogos,
  ROUTES.newsletter,
  ROUTES.pricing,
  ROUTES.announcements,
  ROUTES.productUpdates,
  ROUTES.dashboardAgent,
  ROUTES.tutorials,
  ROUTES.email,
  ROUTES.fastSupport,
  ROUTES.fastSupportModerators,
  ROUTES.featureFlags,
  ROUTES.maintenanceMode,
  ROUTES.generalSettings,
  ROUTES.systemConfiguration,
  ROUTES.databaseBackups,
  ROUTES.aiUsageCosts,
  ROUTES.aiLogs,
  ROUTES.loginHistory,
  ROUTES.workspaceDeletions,
  ROUTES.twoFactor,
  ROUTES.apiMonitoring,
  ROUTES.webhookMonitoring,
  ROUTES.taxCurrency,
  ROUTES.newPurchases,
  ROUTES.renewals,
  ROUTES.refunds,
  ROUTES.analytics,
  ROUTES.applicationLogs,
  ROUTES.sla,
  ROUTES.escalations,
  ROUTES.platformApiKeys,
  ROUTES.integrations,
  ROUTES.coupons,
  ROUTES.creditPacks,
  ROUTES.affiliates,
  ROUTES.branding,
  ROUTES.localization,
  ROUTES.providers,
  ROUTES.media,
  ROUTES.aiRouting,
  ROUTES.aiInstructions,
  ROUTES.usageMessages,
  ROUTES.usageCredits,
  ROUTES.emailDelivery,
  ROUTES.channelHealth,
  ROUTES.adminSessions,
]);

const comingSoonItems = NAV_SECTIONS.flatMap((section) => section.items)
  .flatMap((item) => navDestinations(item).map((page) => ({ ...page, icon: item.icon })))
  .filter((page) => !IMPLEMENTED_ROUTES.has(page.href));

/** Where an administrator lands: a moderator goes straight to Fast Support, everyone else to the dashboard. */
function HomeRedirect() {
  const roles = useAuthStore((state) => state.admin?.roles ?? []);
  return <Navigate to={roles.includes('MODERATOR') ? ROUTES.fastSupport : ROUTES.dashboard} replace />;
}

function Lazy({ label, children }: { label: string; children: React.ReactNode }) {
  return <Suspense fallback={<LoadingState label={label} />}>{children}</Suspense>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.login} element={<AdminLogin />} />
      <Route path={ROUTES.forgotPassword} element={<AdminForgotPassword />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<HomeRedirect />} />

          <Route
            path={ROUTES.dashboard}
            element={
              <Lazy label="Loading dashboard…">
                <Overview />
              </Lazy>
            }
          />

          <Route
            path={ROUTES.profile}
            element={
              <Lazy label="Loading your profile…">
                <ProfilePage />
              </Lazy>
            }
          />

          {/* Every administrator manages their own two-factor, so no permission gate; the platform requirement card is Super Admin only (the API enforces it). */}
          <Route
            path={ROUTES.twoFactor}
            element={
              <Lazy label="Loading two-factor…">
                <TwoFactorPage />
              </Lazy>
            }
          />

          <Route
            path={ROUTES.adminUsers}
            element={
              <AdminRoute permission="admin_users.read">
                <Lazy label="Loading administrators…">
                  <AdminsPage view="administrators" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.roles}
            element={
              <AdminRoute permission="roles.read">
                <Lazy label="Loading roles…">
                  <RolesPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.auditLogs}
            element={
              <AdminRoute permission="audit.read">
                <Lazy label="Loading audit logs…">
                  <AuditLogsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.leads}
            element={
              <AdminRoute permission="leads.read">
                <Lazy label="Loading leads…">
                  <LeadsPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={`${ROUTES.leads}/:organizationId/:leadId`}
            element={
              <AdminRoute permission="leads.read">
                <Lazy label="Loading lead…">
                  <LeadDetailPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.conversations}
            element={
              <AdminRoute permission="conversations.read">
                <Lazy label="Loading conversations…">
                  <ConversationsPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={`${ROUTES.conversations}/:organizationId/:conversationId`}
            element={
              <AdminRoute permission="conversations.read">
                <Lazy label="Loading conversation…">
                  <ConversationDetailPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.orders}
            element={
              <AdminRoute permission="conversations.read">
                <Lazy label="Loading orders…">
                  <OrdersPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.users}
            element={
              <AdminRoute permission="users.read">
                <Lazy label="Loading users…">
                  <UsersPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={`${ROUTES.users}/:userId`}
            element={
              <AdminRoute permission="users.read">
                <Lazy label="Loading the user…">
                  <UserPlanPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.addonCatalog}
            element={
              <AdminRoute permission="addons.read">
                <Lazy label="Loading add-ons…">
                  <AddonCatalogPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={ROUTES.addonRequests}
            element={
              <AdminRoute permission="addons.read">
                <Lazy label="Loading add-on requests…">
                  <AddonRequestsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.organizations}
            element={
              <AdminRoute permission="organizations.read">
                <Lazy label="Loading organizations…">
                  <OrganizationsPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={`${ROUTES.organizations}/:organizationId`}
            element={
              <AdminRoute permission="organizations.read">
                <Lazy label="Loading organization…">
                  <OrganizationDetailPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.plans}
            element={
              <AdminRoute permission="plans.read">
                <Lazy label="Loading plans…">
                  <PlansPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.features}
            element={
              <AdminRoute permission="features.read">
                <Lazy label="Loading features…">
                  <FeaturesPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.channels}
            element={
              <AdminRoute permission="channels.read">
                <Lazy label="Loading channels…">
                  <ChannelsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.ai}
            element={
              <AdminRoute permission="ai.read">
                <Lazy label="Loading AI configuration…">
                  <AiPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.aiProviders}
            element={
              <AdminRoute permission="ai_providers.read">
                <Lazy label="Loading AI providers…">
                  <AiProvidersPage view="gateway" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.aiCreditSystem}
            element={
              <AdminRoute permission="ai_credits.read">
                <Lazy label="Loading the credit system…">
                  <CreditSystemPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.billing}
            element={
              <AdminRoute permission="billing.read">
                <Lazy label="Loading billing overview…">
                  <BillingOverviewPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.subscriptions}
            element={
              <AdminRoute permission="subscriptions.read">
                <Lazy label="Loading subscriptions…">
                  <SubscriptionsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.payments}
            element={
              <AdminRoute permission="payments.read">
                <Lazy label="Loading payments…">
                  <PaymentsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.invoices}
            element={
              <AdminRoute permission="invoices.read">
                <Lazy label="Loading invoices…">
                  <InvoicesPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.docs}
            element={
              <AdminRoute permission="docs.read">
                <Lazy label="Loading documentation…">
                  <DocsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.blog}
            element={
              <AdminRoute permission="blog.read">
                <Lazy label="Loading blog…">
                  <BlogPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={ROUTES.siteLogos}
            element={
              <AdminRoute permission="blog.read">
                <Lazy label="Loading logos…">
                  <SiteLogosPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={ROUTES.newsletter}
            element={
              <AdminRoute permission="blog.read">
                <Lazy label="Loading newsletter…">
                  <NewsletterPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={`${ROUTES.blog}/:id`}
            element={
              <AdminRoute permission="blog.read">
                <Lazy label="Loading article…">
                  <BlogEditorPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.email}
            element={
              <AdminRoute permission="email.read">
                <Lazy label="Loading email…">
                  <EmailPage view="templates" />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={`${ROUTES.emailTemplate}/:key`}
            element={
              <AdminRoute permission="email.read">
                <Lazy label="Loading the template…">
                  <EmailTemplatePage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.announcements}
            element={
              <AdminRoute permission="announcements.read">
                <Lazy label="Loading announcements…">
                  <AnnouncementsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.dashboardAgent}
            element={
              <AdminRoute permission="ai_providers.read">
                <Lazy label="Loading the dashboard agent…">
                  <DashboardAgentPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.productUpdates}
            element={
              <AdminRoute permission="productupdates.read">
                <Lazy label="Loading product updates…">
                  <ProductUpdatesPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.fastSupport}
            element={
              <AdminRoute permission="fastsupport.use">
                <Lazy label="Loading support…">
                  <SupportDeskPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={`${ROUTES.fastSupport}/:id`}
            element={
              <AdminRoute permission="fastsupport.use">
                <Lazy label="Loading the request…">
                  <SupportSessionPage />
                </Lazy>
              </AdminRoute>
            }
          />
          <Route
            path={ROUTES.fastSupportModerators}
            element={
              <AdminRoute permission="fastsupport.moderators">
                <Lazy label="Loading moderators…">
                  <ModeratorsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.tutorials}
            element={
              <AdminRoute permission="tutorials.read">
                <Lazy label="Loading tutorials…">
                  <TutorialsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.pricing}
            element={
              <AdminRoute permission="pricing.read">
                <Lazy label="Loading pricing…">
                  <PricingPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.storage}
            element={
              <AdminRoute permission="storage.read">
                <Lazy label="Loading storage…">
                  <StoragePage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.usage}
            element={
              <AdminRoute permission="usage.read">
                <Lazy label="Loading usage…">
                  <UsagePage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.systemHealth}
            element={
              <AdminRoute permission="system.read">
                <Lazy label="Loading system health…">
                  <ServerHealth />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.featureFlags}
            element={
              <AdminRoute permission="feature_flags.read">
                <Lazy label="Loading feature flags…">
                  <FeatureFlagsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.maintenanceMode}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading maintenance mode…">
                  <MaintenancePage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.generalSettings}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading settings…">
                  <GeneralSettingsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.systemConfiguration}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading the configuration…">
                  <SystemConfigurationPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.databaseBackups}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading the database overview…">
                  <DatabaseBackupsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.aiUsageCosts}
            element={
              <AdminRoute permission="ai_credits.read">
                <Lazy label="Loading AI usage…">
                  <UsageCostsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.aiLogs}
            element={
              <AdminRoute permission="ai_credits.read">
                <Lazy label="Loading the AI logs…">
                  <AiLogsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.workspaceDeletions}
            element={
              <AdminRoute permission="security.read">
                <Lazy label="Loading workspace deletions…">
                  <WorkspaceDeletionsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.loginHistory}
            element={
              <AdminRoute permission="security.read">
                <Lazy label="Loading the sign-in history…">
                  <LoginHistoryPage />
                </Lazy>
              </AdminRoute>
            }
          />

          {/* Placeholders for pages that turned out to already exist elsewhere: old links land where the feature is. */}
          <Route path="/soon/customer-activity" element={<Navigate to={ROUTES.auditLogs} replace />} />
          <Route path="/soon/prompt-templates" element={<Navigate to={ROUTES.aiProviders} replace />} />
          <Route path="/soon/webhooks" element={<Navigate to={ROUTES.webhookMonitoring} replace />} />
          <Route path="/soon/tax-gateways" element={<Navigate to={ROUTES.taxCurrency} replace />} />
          <Route path="/soon/delivery-logs" element={<Navigate to={ROUTES.emailDelivery} replace />} />

          <Route
            path={ROUTES.media}
            element={
              <AdminRoute permission="storage.read">
                <Lazy label="Loading media…">
                  <MediaLibraryPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.providers}
            element={
              <AdminRoute permission="email.read">
                <Lazy label="Loading providers…">
                  <SmtpProvidersPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.localization}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading localization…">
                  <LocalizationPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.branding}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading branding…">
                  <BrandingPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.affiliates}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading affiliates…">
                  <AffiliatesPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.creditPacks}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading credit packs…">
                  <CreditPacksPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.coupons}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading coupons…">
                  <CouponsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.integrations}
            element={
              <AdminRoute permission="api.read">
                <Lazy label="Loading integrations…">
                  <IntegrationsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.platformApiKeys}
            element={
              <AdminRoute permission="api.read">
                <Lazy label="Loading API keys…">
                  <PlatformApiKeysPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.escalations}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading escalations…">
                  <EscalationsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.sla}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading SLA…">
                  <SlaPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.applicationLogs}
            element={
              <AdminRoute permission="api.read">
                <Lazy label="Loading application logs…">
                  <ApplicationLogsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.analytics}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading analytics…">
                  <AnalyticsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.apiMonitoring}
            element={
              <AdminRoute permission="api.read">
                <Lazy label="Loading API monitoring…">
                  <ApiMonitoringPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.webhookMonitoring}
            element={
              <AdminRoute permission="webhooks.read">
                <Lazy label="Loading webhook events…">
                  <WebhookMonitoringPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.taxCurrency}
            element={
              <AdminRoute permission="settings.read">
                <Lazy label="Loading tax and currency…">
                  <TaxCurrencyPage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.newPurchases}
            element={
              <AdminRoute permission="billing.read">
                <Lazy label="Loading payments…">
                  <PlanPurchasesPage key="new" list="new" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.renewals}
            element={
              <AdminRoute permission="billing.read">
                <Lazy label="Loading payments…">
                  <PlanPurchasesPage key="renew" list="renew" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.refunds}
            element={
              <AdminRoute permission="payments.write">
                <Lazy label="Loading refunds…">
                  <RefundsPage />
                </Lazy>
              </AdminRoute>
            }
          />

          {/* The other tabs of pages above. */}
          <Route
            path={ROUTES.adminSessions}
            element={
              <AdminRoute permission="admin_users.read">
                <Lazy label="Loading sessions…">
                  <AdminsPage view="sessions" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.aiRouting}
            element={
              <AdminRoute permission="ai_providers.read">
                <Lazy label="Loading AI routing…">
                  <AiProvidersPage view="routing" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.aiInstructions}
            element={
              <AdminRoute permission="ai_providers.read">
                <Lazy label="Loading AI instructions…">
                  <AiProvidersPage view="instructions" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.emailDelivery}
            element={
              <AdminRoute permission="email.read">
                <Lazy label="Loading email delivery…">
                  <EmailPage view="delivery" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.usageMessages}
            element={
              <AdminRoute permission="usage.read">
                <Lazy label="Loading message usage…">
                  <UsagePage view="messages" />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.usageCredits}
            element={
              <AdminRoute permission="ai_credits.read">
                <Lazy label="Loading credit usage…">
                  <CreditUsagePage />
                </Lazy>
              </AdminRoute>
            }
          />

          <Route
            path={ROUTES.channelHealth}
            element={
              <AdminRoute permission="api.read">
                <Lazy label="Loading channel health…">
                  <IntegrationsPage view="health" />
                </Lazy>
              </AdminRoute>
            }
          />

          {/* Addresses from before the sidebar was consolidated. */}
          {Object.entries(LEGACY_PATHS).map(([from, to]) => (
            <Route key={from} path={`${from}/*`} element={<LegacyRedirect from={from} to={to} />} />
          ))}
          <Route path="/email" element={<LegacyEmailRedirect />} />

          {comingSoonItems.map((item) => (
            <Route
              key={item.href}
              path={item.href}
              element={
                <AdminRoute permission={item.permission}>
                  <ComingSoon title={item.label} icon={item.icon} />
                </AdminRoute>
              }
            />
          ))}
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
