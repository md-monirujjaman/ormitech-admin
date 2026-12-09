export type KeyStatus = 'active' | 'expired' | 'revoked';

export interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  status: KeyStatus;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  createdBy: string | null;
}

export interface ApiKeyList {
  scopes: Array<{ scope: string; label: string }>;
  keys: ApiKeyRow[];
}

export interface CreatedKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  expiresAt: string | null;
  /** The full key. Present only in the response that creates it. */
  key: string;
}

export interface CreateKeyInput {
  name: string;
  scopes: string[];
  expiresAt?: string;
}

export interface IntegrationRow {
  key: string;
  name: string;
  description: string | null;
  availability: string;
  connected: number;
  error: number;
  pending: number;
  disconnected: number;
  workspaces: number;
  lastHealthCheckAt: string | null;
}
