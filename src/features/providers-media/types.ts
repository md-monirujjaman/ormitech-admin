export interface EmailProvider {
  configured: boolean;
  host: string | null;
  port: number;
  security: string;
  username: string | null;
  passwordSet: boolean;
  sender: string | null;
  senderName: string | null;
  replyTo: string | null;
  deliveries: {
    last24h: { sent: number; failed: number; queued: number };
    last7d: { sent: number; failed: number; queued: number };
    lastFailure: { code: string | null; at: string } | null;
  };
}

export interface EmailVerifyResult {
  ok: boolean;
  code: string | null;
}

export type MediaKind = 'image' | 'pdf' | 'document' | 'spreadsheet' | 'audio' | 'video' | 'archive' | 'text';

export interface MediaItem {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  mimeType: string;
  kind: MediaKind;
  category: string;
  sizeBytes: number;
  status: string;
  scanStatus: string;
  createdAt: string;
  previewable: boolean;
}

export interface MediaPage {
  items: MediaItem[];
  total: number;
  page: number;
  limit: number;
}

export interface MediaDetail extends MediaItem {
  storage: { provider: string | null; path: string };
  references: Array<{ type: string; label: string }>;
  canDelete: boolean;
}

export interface MediaFilters {
  search: string;
  kind: string;
  category: string;
  scan: string;
  from: string;
  to: string;
  page: number;
}
