import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards the Caddyfile's security headers against drift. See the client repo's
 * src/security-headers.caddy.test.js (same Caddyfile shape) for the full rationale: the CSP's script-src allows
 * exactly one inline script by sha256 hash, and this fails if index.html's inline theme-init script changes
 * without the hash being updated, or if a new inline script is added without one.
 */

const caddyfile = readFileSync(resolve(import.meta.dirname, "../Caddyfile"), "utf8");
const indexHtml = readFileSync(resolve(import.meta.dirname, "../index.html"), "utf8");

const sha256 = (text: string): string => `sha256-${createHash("sha256").update(text).digest("base64")}`;

function inlineScripts(html: string): string[] {
  const scripts: string[] = [];
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const attrs = match[1] ?? "";
    const body = match[2]!;
    if (!/\bsrc=/.test(attrs) && body.trim().length > 0) scripts.push(body);
  }
  return scripts;
}

function headerBlock(caddyfileText: string): string {
  const match = /header\s*\{([\s\S]*?)\n\t\}/.exec(caddyfileText);
  if (!match) throw new Error("No top-level `header { ... }` block found in the Caddyfile");
  return match[1]!;
}

function cspValue(headerBlockText: string): string {
  const match = /\bContent-Security-Policy\s+`([^`]*)`/.exec(headerBlockText);
  if (!match) throw new Error("No enforced Content-Security-Policy directive found in the header block");
  return match[1]!;
}

describe("Caddyfile security headers", () => {
  const block = headerBlock(caddyfile);
  const csp = cspValue(block);

  it("keeps the baseline headers this app relies on", () => {
    for (const name of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Strict-Transport-Security", "Permissions-Policy"]) {
      expect(block, `${name} is missing from the Caddyfile's header block`).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  it("enforces the policy instead of only reporting", () => {
    expect(block).toMatch(/\bContent-Security-Policy\s+`/);
    expect(block).not.toContain("Content-Security-Policy-Report-Only");
  });

  it("hashes the inline script in index.html and lists exactly that hash in script-src", () => {
    const scripts = inlineScripts(indexHtml);
    expect(scripts.length, "expected index.html to still have its inline theme-init script").toBeGreaterThan(0);

    const expectedHashes = scripts.map(sha256);
    for (const hash of expectedHashes) {
      expect(csp, `script-src is missing '${hash}' for an inline script in index.html`).toContain(`'${hash}'`);
    }

    const allowedHashes = [...csp.matchAll(/'sha256-[^']+'/g)].map((m) => m[0].slice(1, -1));
    for (const hash of allowedHashes) {
      expect(expectedHashes, `script-src allows '${hash}', which does not match any inline script in index.html anymore`).toContain(hash);
    }
  });

  it("still allows the Turnstile widget script and the API origin", () => {
    expect(csp).toContain("https://challenges.cloudflare.com");
    expect(caddyfile).toContain("https://api.ormitechit.com wss://api.ormitechit.com");
  });

  it('allows calls to the API of this host and no inline or evaluated script', () => {
    const directive = (name: string): string => csp.split('; ').find((part) => part.startsWith(`${name} `)) ?? '';
    expect(directive('connect-src')).toContain('{csp_api}');
    expect(directive('script-src')).not.toContain('unsafe');
  });
});
