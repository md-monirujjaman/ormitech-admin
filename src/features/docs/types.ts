export type DocStatus = 'draft' | 'published' | 'archived';

export interface DocPageMeta {
  id: string;
  slug: string;
  path: string;
  title: string;
  description: string | null;
  icon: string | null;
  position: number;
  status: DocStatus;
  updatedAt: string;
  featured?: boolean;
  /** Published, and edited since: the site still shows the published text. */
  hasUnpublishedChanges?: boolean;
}

export interface DocSectionNode {
  id: string;
  slug: string;
  path: string;
  title: string;
  icon: string | null;
  position: number;
  status: DocStatus;
  parentId: string | null;
  pages: DocPageMeta[];
  children: DocSectionNode[];
}

export interface DocPage {
  id: string;
  sectionId: string;
  slug: string;
  path: string;
  title: string;
  description: string | null;
  icon: string | null;
  content: string;
  position: number;
  status: DocStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  tags: string[];
  featured: boolean;
  searchable: boolean;
  hasUnpublishedChanges: boolean;
  publishedRevision: number | null;
  authorName: string | null;
  editorName: string | null;
  /** Things worth a second look. They do not stop a publish. */
  warnings: string[];
}

export interface DocRevision {
  id: string;
  number: number;
  reason: 'publish' | 'baseline';
  title: string;
  createdAt: string;
  createdByName: string | null;
  /** The one the site shows. */
  current: boolean;
}

export interface DocRevisionContent {
  id: string;
  number: number;
  title: string;
  description: string | null;
  content: string;
}

export interface DocProblemPage {
  pageId: string;
  path: string;
  title: string;
  problems: { link: string; reason: string }[];
}

export interface DocAsset {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface CreateSectionInput {
  title: string;
  slug?: string;
  icon?: string;
  parentId?: string;
  status?: DocStatus;
}

export interface UpdateSectionInput {
  title?: string;
  slug?: string;
  icon?: string | null;
  parentId?: string | null;
  status?: DocStatus;
}

export interface CreatePageInput {
  sectionId: string;
  title: string;
  slug?: string;
  description?: string | null;
  icon?: string;
  content?: string;
  status?: DocStatus;
}

export interface UpdatePageInput {
  sectionId?: string;
  title?: string;
  slug?: string;
  description?: string | null;
  icon?: string | null;
  content?: string;
  status?: DocStatus;
  seoTitle?: string | null;
  seoDescription?: string | null;
  tags?: string[];
  featured?: boolean;
  searchable?: boolean;
}

export interface ReorderInput {
  kind: 'section' | 'page';
  parentId?: string | null;
  ids: string[];
}
