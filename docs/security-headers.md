# Security response headers (Caddyfile)

This repo had no Caddyfile before — Railpack generated one at deploy time, invisible to the repo. It's now
checked in, mirroring `ormitech-client`'s Caddyfile (same build shape: Vite, hashed `/assets/*`). That also gets
admin the same fix client needed for a real incident there: a missing hashed asset answering 200 with the SPA
shell instead of 404 got cached by Cloudflare and browsers for hours and left the app blank after a deploy.

Added: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`,
`Permissions-Policy: geolocation=(), camera=(), microphone=()`, and `Content-Security-Policy`.

## The policy is enforced
A `Content-Security-Policy` blocks what it does not list: a new outside host (script, frame, API, font, media) must be added to the Caddyfile,
or that feature stops working in the browser with nothing in the server logs. The console names the blocked address and the directive.

- `{csp_api}` come from the `map` above the header block: staging talks to its own API, every other host to the live one.
- `static.cloudflareinsights.com` is the analytics script Cloudflare adds to every page.

## The sha256 hash in script-src
`index.html` has two inline `<script>` tags (no `src`): the theme-init script, and the one that loads the page again when a build file is
missing during a deploy. Static SPA, no per-request nonce, so each is
allow-listed by the sha256 hash of its exact content rather than `'unsafe-inline'`. Edit it, or add a new inline
script, and `src/security-headers.caddy.test.ts` fails with the hash to add.

## This Caddyfile is new — check it against what Railpack was actually doing
Because there was no Caddyfile before, this one needs a side-by-side check against the current production
behavior before it ships, not just against client's: confirm Railpack's auto-generated config didn't do anything
this one doesn't (for example a different `try_files` order, or serving something from a path client doesn't
have). The safest way is to compare a build served by this Caddyfile against the current live admin panel, page
by page, once this is deployed to a preview/staging environment — not by reading Railpack's source.

## Verifying a change locally
```bash
npm run build
caddy run --config Caddyfile --adapter caddyfile   # separate terminal; add PORT=8098 to not clash with :80
curl -sD - -o /dev/null http://localhost:8098/
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8098/assets/nope.js   # 404, not 200 html
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8098/organizations   # SPA shell, 200
```
`npm run test` (`security-headers.caddy.test.ts`) checks the header set and the hash without needing `caddy`.
