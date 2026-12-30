import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { docsApi } from '../docsApi';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { PageEditor } from '../components/PageEditor';
import { DOC_EXTENSIONS } from '../components/docExtensions';
import type { DocPage } from '../types';

afterEach(cleanup);

const SAMPLE = [
  '## Heading',
  '',
  '| Limit | Test |',
  '| --- | --- |',
  '| One key | `ot_test_` and a [link](/docs/developers/api-reference/errors) |',
  '',
  '```bash',
  'curl "$ORMITECH_API/me" -H "Authorization: Bearer $ORMITECH_API_KEY"',
  '```',
  '',
  '> A quote with **bold** text.',
  '',
  '1. One',
  '2. Two',
].join('\n');

const roundTrip = (markdown: string) => {
  const editor = new Editor({ extensions: DOC_EXTENSIONS, content: markdown, contentType: 'markdown' });
  const out = { markdown: editor.getMarkdown(), json: editor.getJSON() };
  editor.destroy();
  return out;
};

describe('visual editor', () => {
  it('can insert a table, which is written as markdown', () => {
    const editor = new Editor({ extensions: DOC_EXTENSIONS });
    editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true });
    expect(editor.getMarkdown()).toMatch(/\|\s*---/);
    editor.destroy();
  });

  it('keeps tables, code languages and links when a page is saved from it', () => {
    const first = roundTrip(SAMPLE);
    expect(first.markdown).toContain('```bash');
    expect(first.markdown).toMatch(/\|\s*Limit\s*\|\s*Test\s*\|/);
    expect(first.markdown).toContain('](/docs/developers/api-reference/errors)');
    expect(roundTrip(first.markdown).json).toEqual(first.json);
  });
});

describe('preview', () => {
  it('reads back the entities the visual editor writes, but leaves code alone', () => {
    render(<MarkdownPreview source={'Activity &amp; Logs and `&amp;`'} />);
    expect(document.body.textContent).toBe('Activity & Logs and &amp;');
  });

  it('shows a table, points docs links at the docs site and never makes a script link', () => {
    render(<MarkdownPreview source={`${SAMPLE}\n\n[bad](javascript:alert(1)) <img src=x onerror=alert(1)>`} />);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'link' }).getAttribute('href')).toMatch(/^https:\/\/[^/]+\/docs\/developers\/api-reference\/errors$/);
    expect(screen.queryByRole('link', { name: 'bad' })).toBeNull();
    expect(document.querySelector('img')).toBeNull();
  });
});

const page: DocPage = {
  id: 'p1',
  sectionId: 's1',
  slug: 'quickstart',
  path: 'developers/getting-started/quickstart',
  title: 'Quickstart',
  description: null,
  icon: null,
  content: 'Text',
  position: 0,
  status: 'published',
  publishedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  seoTitle: null,
  seoDescription: null,
  tags: [],
  featured: false,
  searchable: true,
  hasUnpublishedChanges: false,
  publishedRevision: 1,
  authorName: null,
  editorName: null,
  warnings: [],
};

const editor = (value: DocPage, canWrite = true) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PageEditor page={value} canWrite={canWrite} sections={[{ id: 's1', label: 'Getting Started' }]} onDelete={() => undefined} onDirtyChange={() => undefined} onSaved={() => undefined} />
    </QueryClientProvider>,
  );

describe('page editor', () => {
  it('saves a draft without publishing, and publishes only when asked', async () => {
    const update = vi.spyOn(docsApi, 'updatePage').mockResolvedValue({ ...page, title: 'Quickstart 2', hasUnpublishedChanges: true });
    const user = userEvent.setup();
    editor(page);
    await user.type(screen.getByLabelText('Title'), ' 2');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(update).toHaveBeenLastCalledWith('p1', { title: 'Quickstart 2' }));
    expect(await screen.findByText(/still shows the published text/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Publish changes' }));
    await waitFor(() => expect(update).toHaveBeenLastCalledWith('p1', { status: 'published' }));
  });

  it('archives through the archive call', async () => {
    const archive = vi.spyOn(docsApi, 'archivePage').mockResolvedValue({ ...page, status: 'archived' });
    const user = userEvent.setup();
    editor(page);
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(archive).toHaveBeenCalledWith('p1'));
    expect(await screen.findByRole('button', { name: 'Move to drafts' })).toBeTruthy();
  });

  it('gives a reader no way to change anything', () => {
    editor(page, false);
    for (const name of ['Save draft', 'Publish changes', 'Unpublish', 'Archive', 'Delete']) expect(screen.queryByRole('button', { name })).toBeNull();
  });
});
