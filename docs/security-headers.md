# Security response headers (Caddyfile)

This repo had no Caddyfile before — Railpack generated one at deploy time, invisible to the repo. It's now
checked in, mirroring `ormitech-client`'s Caddyfile (same build shape: Vite, hashed `/assets/*`). That also gets
admin the same fix client needed for a real incident there: a missing hashed asset answering 200 with the SPA
shell instead of 404 got cached by Cloudflare and browsers for hours and left the app blank after a deploy.

Added: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`,
`Permissions-Policy: geolocation=(), camera=(), microphone=()`, and `Content-Security-Policy-Report-Only`.

## Why Report-Only
CSP is in **Report-Only** mode: it can only report a violation (to the browser's own devtools console right now —
no `report-to`/`report-uri` collector is wired up), never block anything. Nothing can break from this as shipped.
Before switching to an enforcing `Content-Security-Policy`:
1. Deploy this as-is and use the admin panel normally for a few days.
2. Check the devtools console for `Content-Security-Policy-Report-Only` violation messages. None are expected —
   Turnstile, the API origin, and the one inline script in `index.html` are already allow-listed — but this is
   the step that would catch one before it becomes a real break.
3. Only then change `Content-Security-Policy-Report-Only` to `Content-Security-Policy`.

## The sha256 hash in script-src
`index.html` has one inline `<script>` (no `src`): the theme-init script. Static SPA, no per-request nonce, so it's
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
