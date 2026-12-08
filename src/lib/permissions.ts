import type { Permission, Role, RoleName } from '@/types/auth';

const ALL_PERMISSIONS: Permission[] = [
  'organizations.read', 'organizations.write',
  'users.read', 'users.write',
  'conversations.read', 'conversations.write',
  'leads.read', 'leads.write',
  'plans.read', 'plans.write',
  'addons.read', 'addons.write',
  'features.read', 'features.write',
  'ai.read', 'ai.write',
  'ai_providers.read', 'ai_providers.write',
  'ai_credits.read', 'ai_credits.write',
  'channels.read', 'channels.write',
  'billing.read', 'billing.write',
  'subscriptions.read', 'subscriptions.write',
  'payments.read', 'payments.write',
  'invoices.read', 'invoices.write',
  'usage.read',
  'storage.read',
  'docs.read', 'docs.write',
  'blog.read', 'blog.write',
  'pricing.read', 'pricing.write',
  'announcements.read', 'announcements.write',
  'productupdates.read', 'productupdates.write',
  'tutorials.read', 'tutorials.write',
  'fastsupport.use', 'fastsupport.moderators',
  'api.read', 'api.write',
  'webhooks.read', 'webhooks.write',
  'integrations.read', 'integrations.write',
  'system.read',
  'jobs.read', 'jobs.write',
  'admin_users.read', 'admin_users.write',
  'roles.read', 'roles.write',
  'audit.read',
  'security.read',
  'settings.read', 'settings.write',
  'email.read', 'email.write',
  'notifications.read', 'notifications.write',
  'feature_flags.read', 'feature_flags.write',
  'support.read', 'support.write',
];

/** The public-content screens. The API gives them to `content_admin` and `super_admin` only, so an operator (`ADMIN`) must not be shown them. */
const CONTENT_PERMISSIONS: Permission[] = ['docs.read', 'docs.write', 'blog.read', 'blog.write', 'pricing.read', 'pricing.write', 'announcements.read', 'announcements.write', 'productupdates.read', 'productupdates.write', 'tutorials.read', 'tutorials.write'];

/** Screens the API gives to `super_admin` only (the add-on catalog and requests). An operator (`ADMIN`) must not be shown them: the API would answer 403. */
const SUPER_ADMIN_ONLY_PERMISSIONS: Permission[] = ['addons.read', 'addons.write'];

/**
 * Role → permission mapping the Admin UI ships with today. This governs UI visibility only: which nav items,
 * buttons and pages an admin sees. It is not authorization — see the module comment on `usePermissions` in
 * `hooks/usePermissions.ts`. The real permission check for every write happens on `ormitech-api`, which must
 * enforce its own copy of this mapping (or better, be the single source of truth this file mirrors) independent
 * of anything the browser reports.
 */
export const ROLE_DEFINITIONS: Role[] = [
  {
    name: 'SUPER_ADMIN',
    label: 'Super Admin',
    description: 'Full platform access, including admin user and role management.',
    permissions: ALL_PERMISSIONS,
  },
  {
    name: 'ADMIN',
    label: 'Admin',
    description: 'Full operational access; cannot manage other admin accounts, roles, AI providers, AI credits, email templates, platform settings or feature flags.',
    permissions: ALL_PERMISSIONS.filter((p) => !CONTENT_PERMISSIONS.includes(p) && !SUPER_ADMIN_ONLY_PERMISSIONS.includes(p) && p !== 'admin_users.write' && p !== 'roles.write' && p !== 'fastsupport.use' && p !== 'fastsupport.moderators' && p !== 'storage.read' && p !== 'ai_providers.read' && p !== 'ai_providers.write' && p !== 'ai_credits.read' && p !== 'ai_credits.write' && p !== 'email.read' && p !== 'email.write' && p !== 'settings.read' && p !== 'settings.write' && p !== 'feature_flags.read' && p !== 'feature_flags.write' && p !== 'security.read' && p !== 'api.read' && p !== 'webhooks.read' && p !== 'payments.write'),
  },
  {
    name: 'MODERATOR',
    label: 'Moderator',
    description: 'Handles Fast Support requests and nothing else.',
    permissions: ['fastsupport.use'],
  },
  {
    name: 'SUPPORT_ADMIN',
    label: 'Support Admin',
    description: 'Customer-facing support: organizations, users, conversations, leads and tickets.',
    permissions: [
      'organizations.read', 'users.read', 'users.write',
      'conversations.read', 'conversations.write',
      'leads.read', 'leads.write',
      'support.read', 'support.write',
      'docs.read', 'notifications.read',
    ],
  },
  {
    name: 'BILLING_ADMIN',
    label: 'Billing Admin',
    description: 'Subscriptions, payments, invoices and usage.',
    permissions: [
      'organizations.read', 'users.read', 'plans.read',
      'billing.read', 'billing.write',
      'subscriptions.read', 'subscriptions.write',
      'payments.read', 'payments.write',
      'invoices.read', 'invoices.write',
      'usage.read',
    ],
  },
  {
    name: 'CONTENT_ADMIN',
    label: 'Content Admin',
    description: 'Documentation, blog, pricing, announcements, product updates, tutorials and feature descriptions.',
    permissions: ['docs.read', 'docs.write', 'blog.read', 'blog.write', 'pricing.read', 'pricing.write', 'announcements.read', 'announcements.write', 'productupdates.read', 'productupdates.write', 'tutorials.read', 'tutorials.write', 'features.read'],
  },
  {
    name: 'ANALYTICS_ADMIN',
    label: 'Analytics Admin',
    description: 'Read-only access to usage, system and audit data for reporting.',
    permissions: [
      'organizations.read', 'users.read', 'conversations.read', 'leads.read',
      'billing.read', 'subscriptions.read', 'payments.read', 'invoices.read',
      'usage.read', 'system.read', 'audit.read',
    ],
  },
];

const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = Object.fromEntries(
  ROLE_DEFINITIONS.map((role) => [role.name, role.permissions]),
) as Record<RoleName, Permission[]>;

export function resolvePermissions(roles: RoleName[]): Permission[] {
  const set = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) set.add(permission);
  }
  return Array.from(set);
}

export function hasPermission(granted: Permission[], required?: Permission): boolean {
  if (!required) return true;
  return granted.includes(required);
}

export function hasAnyPermission(granted: Permission[], required: Permission[]): boolean {
  if (required.length === 0) return true;
  return required.some((permission) => granted.includes(permission));
}

export function hasAllPermissions(granted: Permission[], required: Permission[]): boolean {
  return required.every((permission) => granted.includes(permission));
}
