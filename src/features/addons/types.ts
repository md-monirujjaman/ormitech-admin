/** Shapes of the user plan and add-on routes of ormitech-api (`/admin/users/:userId/subscription`, `/admin/addon-catalog`, `/admin/addon-requests`). */

export type AddonKind = 'feature' | 'limit';

export type PlanLimit = { kind: 'limited'; value: number } | { kind: 'unlimited'; value: null } | { kind: 'disabled'; value: null };

export interface SubscriptionPlan {
  slug: string;
  name: string;
  /** The feature keys the plan includes. */
  features: string[];
  limits: Record<string, PlanLimit>;
}

export interface UserAddon {
  key: string;
  name: string;
  kind: AddonKind;
  quantity: number;
  includedInPlan: boolean;
  reason: string | null;
  createdAt: string;
}

export interface SubscriptionCatalogEntry {
  key: string;
  name: string;
  kind: AddonKind;
  targetKey: string;
  unitAmount: number | null;
  priceUsd: string | null;
  enabled: boolean;
  includedInPlan: boolean;
}

export interface UserSubscription {
  user: { id: string; name: string; email: string };
  plan: { slug: string; name: string };
  plans: SubscriptionPlan[];
  addons: UserAddon[];
  catalog: SubscriptionCatalogEntry[];
  workspaces: Array<{ id: string; name: string }>;
}

export interface CatalogItem {
  key: string;
  kind: AddonKind;
  targetKey: string;
  name: string;
  description: string;
  unitAmount: number | null;
  priceUsd: string | null;
  enabled: boolean;
  sort: number;
  /** How many accounts have it. */
  accounts: number;
}

export interface CatalogInput {
  kind: AddonKind;
  targetKey: string;
  name: string;
  description?: string;
  unitAmount?: number;
  priceUsd?: string | null;
  enabled?: boolean;
  sort?: number;
}

export type RequestStatus = 'open' | 'granted' | 'dismissed';

export interface AddonRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  organizationId: string | null;
  organizationName: string | null;
  addonKey: string;
  addonName: string;
  note: string | null;
  status: RequestStatus;
  createdAt: string;
  handledAt: string | null;
}
