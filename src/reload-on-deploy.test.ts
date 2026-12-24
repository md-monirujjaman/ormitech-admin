import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const html = readFileSync(resolve(import.meta.dirname, '../index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s?.includes('__reloadForNewBuild')) ?? '';

/** One page load: a fresh run of the script, and how it answers a build file that is missing. */
function openPageWithMissingFile() {
  const waits: number[] = [];
  const fakeWindow: { addEventListener: () => void; __reloadForNewBuild?: () => void } = { addEventListener: () => {} };
  const run = new Function('window', 'setTimeout', 'location', script);
  run(fakeWindow, (_go: unknown, ms: number) => waits.push(ms), { reload() {} });
  fakeWindow.__reloadForNewBuild?.();
  fakeWindow.__reloadForNewBuild?.();
  return waits;
}

describe('a build file that is missing while a deploy switches over', () => {
  beforeEach(() => {
    sessionStorage.clear();
    document.body.innerHTML = '';
  });

  it('loads the page again five times with longer waits, once per page, then asks the person', () => {
    const waits = [1, 2, 3, 4, 5].map(() => openPageWithMissingFile());
    expect(waits).toEqual([[0], [2000], [4000], [8000], [15000]]);
    document.body.innerHTML = '';
    expect(openPageWithMissingFile()).toEqual([]);
    expect(document.body.textContent).toContain('could not load');
    expect(document.querySelector('button')?.textContent).toBe('Refresh');
  });

  it('starts over for a later deploy', () => {
    sessionStorage.setItem('ormitech-asset-reload', JSON.stringify({ first: Date.now() - 600_000, tries: 5 }));
    expect(openPageWithMissingFile()).toEqual([0]);
  });

  it('never reloads by itself when the browser keeps no storage', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked, clear: () => {} });
    expect(openPageWithMissingFile()).toEqual([]);
    expect(document.body.textContent).toContain('could not load');
    vi.unstubAllGlobals();
  });
});
