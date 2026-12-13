# Research: CPU Time on Workers

**Feature**: 002-cpu-on-workers | **Date**: 2026-12-13

## R1. Is `/` static or dynamic?

**Finding**: Static. `npx opennextjs-cloudflare build` (Next.js 16.5.1, OpenNext 1.21.0) reports:

```text
┌ ○ /
├ ○ /_not-found
├ ƒ /api/chat
├ ○ /apple-icon.png
└ ○ /icon.png
```

The build writes the prerendered page to `.open-next/cache/<build-id>/index.cache`, but
`open-next.config.ts` calls `defineCloudflareConfig()` with no `incrementalCache`. OpenNext then
has nowhere to read that entry from, so the Worker renders the page on every request. Production
confirms it: `GET https://devsimoes.com/` answers `x-nextjs-cache: MISS` and `x-nextjs-prerender: 1`
on every request.

**Decision**: Configure the read-only **static assets incremental cache**
(`staticAssetsIncrementalCache` from `@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache`).
`opennextjs-cloudflare deploy` already runs `populateCache`, which uploads the entries under
`cdn-cgi/_next_cache` in the Worker's own static assets. Workers Builds runs that same deploy
command, so no build setting changes.

**Rationale**: The site has no ISR, no `revalidate` and no on-demand revalidation. A read-only cache
filled at deploy time matches it exactly, costs nothing, and needs no new binding or bucket.

**Alternatives considered**:
- **R2 incremental cache**: supports revalidation the site does not use; adds a bucket and a binding.
- **KV incremental cache**: same, plus eventual consistency.
- **Serve `index.html` as a plain static asset at `/`** (zero Worker): skips the Worker entirely, but
  bypasses Next.js headers and the RSC payload that client navigation and prefetch request with the
  `RSC` header. Kept as a follow-up only if R1 does not reach the target.
- **Cloudflare Cache Rule in front of the Worker**: on a Workers custom domain the Worker runs before
  the cache, so a Cache Rule does not avoid the invocation.

## R2. Icons and well-known files

**Findings** (production, 2026-12-13):

| Path | Served by | Result |
|---|---|---|
| `/icon.png` | static assets (`public/icon.png` wins over `src/app/icon.png`) | 200, no Worker |
| `/favicon.png` | static assets (`public/`) | 200, no Worker |
| `/apple-icon.png` | Worker (`src/app/apple-icon.png` metadata route) | 200, `x-nextjs-cache: MISS` |
| `/favicon.ico` | Worker | 404, renders the not-found page |
| `/robots.txt` | Worker | 200 `text/plain`, `X-Opennext: 1`. Confirmed 2026-12-13: Cloudflare's managed robots.txt (content signals) is on and merges with whatever the origin serves; with `public/robots.txt` that origin fetch is a static asset, so no setting change is needed |
| `/.well-known/security.txt` | Worker | 404 |

**Decisions**:
- Move `src/app/apple-icon.png` to `public/apple-icon.png` and delete the duplicate `src/app/icon.png`.
  Declare both in `metadata.icons` in `src/app/layout.tsx` so the `<link>` tags stay the same.
- Add `public/favicon.ico`, generated from the existing `icon.png` at implementation time.
- Add `public/robots.txt` (`User-agent: *` / `Allow: /`). It holds no personal data.
- Serve `/.well-known/security.txt` from a route handler `src/app/.well-known/security.txt/route.ts`
  with `export const dynamic = "force-static"`, built from `RESUME_DATA.contact.email`. A file in
  `public/` would hardcode the email and break Principle VI. The handler is prerendered, so it is
  served from the incremental cache from R1.

**Alternatives considered**: a prebuild script that writes `public/.well-known/security.txt` from
`resume.ts` (adds a build step and a generated file to ignore); a Next.js `app/robots.ts` metadata
route (works, but goes through the Worker for a file with no dynamic content).

## R3. `www` and apex both render

**Decision**: A Cloudflare **Single Redirect** rule on the `devsimoes.com` zone:
`http.host eq "www.devsimoes.com"` → `301` to `https://devsimoes.com${path}`, preserving the query
string. Redirect Rules run in the request phase, before the Worker. Keep `www.devsimoes.com` as a
Worker custom domain in `wrangler.jsonc` so its proxied DNS record and certificate stay managed;
the rule answers before the Worker is reached.

**Applied 2026-12-13**: rule "www to apex", expression `(http.host eq "www.devsimoes.com")`, dynamic
target `concat("https://devsimoes.com", http.request.uri.path)`, 301, query string preserved. The
wildcard form `*://www.devsimoes.com/*` is rejected by the dashboard. `http://www` takes two edge hops
(Always Use HTTPS first, then this rule); neither reaches the Worker.

**Alternatives considered**: redirect inside the Worker (still one invocation per `www` request);
remove the `www` custom domain (then a separate proxied DNS record and certificate must be kept by hand).

## R4. Scanners reach the Worker

**Decision**: One WAF **custom rule** (Free plan allows 5) with action **Block**:

```text
(http.request.uri.path contains "/.env") or
(http.request.uri.path contains "/.git") or
(http.request.uri.path contains "wp-") or
(http.request.uri.path contains "laravel") or
(ends_with(http.request.uri.path, ".php"))
```

Custom rules run before the Worker. None of these paths exist in the site, and `/.well-known/` is
not matched.

**Alternatives considered**: handling them in Next.js middleware (still an invocation); Bot Fight
Mode (broader, can challenge real visitors and tools).

## R5. Measuring

**Decision**: Use the same Workers Logs query as the spec (7 days, grouped by URL, avg and p99 of
`$workers.cpuTimeMs`) after a week, and spot-check right after deploy with response headers:
`x-nextjs-cache: HIT` on `/`, no `x-opennext` on static files, `301` on `www`, `403` on scanner paths.

## R6. Edge configuration lives outside the repository

The Redirect Rule and the WAF rule are zone settings in the Cloudflare dashboard, not code. They are
documented in `quickstart.md` with their exact expressions so they can be recreated. Managing them as
code (Terraform or the API) is out of scope for a single zone with two rules.
