import { describe, expect, it } from 'vitest';
import { findNavMatch, findNavMeta } from '@/lib/navigation';
import { ROUTES } from '@/lib/constants';

describe('navigation around /ai', () => {
  it('titles each page after its own tab, and nested detail pages after their parent', () => {
    expect(findNavMeta(ROUTES.ai)).toEqual({ title: 'Configuration', section: 'AI' });
    expect(findNavMeta(ROUTES.aiProviders)).toEqual({ title: 'Gateway', section: 'AI' });
    expect(findNavMeta(ROUTES.aiRouting)).toEqual({ title: 'Routing', section: 'AI' });
    expect(findNavMeta(`${ROUTES.organizations}/org_123`).title).toBe('Organizations');
    expect(findNavMeta(ROUTES.workspaceDeletions).title).toBe('Deletions');
    expect(findNavMeta('/nowhere')).toEqual({ title: 'OrmiTech Admin', section: null });
  });

  it('lights exactly one entry, on list pages and on detail pages', () => {
    expect(findNavMatch(ROUTES.ai)?.item.label).toBe('AI');
    expect(findNavMatch(ROUTES.aiProviders)?.item.label).toBe('AI');
    expect(findNavMatch(`${ROUTES.blog}/42`)?.item.label).toBe('Content');
    expect(findNavMatch(`${ROUTES.conversations}/org/conv`)?.item.label).toBe('Tenant Activity');
  });
});
