import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';

/** Only these may be a link: the same schemes the docs site renders. Anything else (javascript:, data:) is refused. */
export const SAFE_LINK = /^(https?:\/\/|mailto:|\/|#)/i;

/**
 * What the editor understands. Anything it does not is lost when a page is edited here, so this has to cover all the
 * markdown the pages use, tables included (a test keeps that true).
 */
export const DOC_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    // Underline has no markdown form, so it would be lost when the page is saved.
    underline: false,
    link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noreferrer noopener', target: '_blank' }, isAllowedUri: (url: string) => SAFE_LINK.test(url) },
  }),
  Image.configure({ inline: false, allowBase64: false }),
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  Markdown,
];
