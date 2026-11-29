import type { LimitValue } from './entitlements';

export type KnowledgeSourceType = 'website' | 'document' | 'faq' | 'manual';
export type KnowledgeSourceStatus = 'pending' | 'ready' | 'failed' | 'disabled';
export type KnowledgeSourceOrigin = 'business_information' | 'rules_digest' | 'product_pdf' | 'file_manager' | 'lesson' | 'document';

export interface KnowledgeSource {
  id: string;
  type: KnowledgeSourceType;
  label: string;
  status: KnowledgeSourceStatus;
  /** Where it comes from (older API versions do not say). */
  origin?: KnowledgeSourceOrigin;
  /** Pieces of text the AI can look up. */
  chunkCount?: number;
  updatedAt: string;
}

/**
 * Per-organization AI settings.
 *
 * `model` is the platform's Model 1 (chosen under AI Gateway & Models, the same for every workspace) and is read-only here;
 * `systemPrompt` is the workspace's own instructions (what the owner wrote and AI Train added); `knowledgeSources` is read-only:
 * the owner's documents and what the AI reads, as ormitech-api indexes them.
 */
export interface AiConfiguration {
  aiEnabled: boolean;
  aiBotEnabled: boolean;
  humanHandoverEnabled: boolean;
  conversationLimit: LimitValue;
  messageLimit: LimitValue;
  model: string | null;
  systemPrompt: string;
  imageReadEnabled: boolean;
  voiceEnabled: boolean;
  commentReplyEnabled: boolean;
  followUpEnabled: boolean;
  followUpDelayMinutes: number;
  linkReadEnabled: boolean;
  knowledgeSources: KnowledgeSource[];
  updatedAt: string;
}
