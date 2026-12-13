# Feature Specification: CPU Time on Workers

**Feature Branch**: `002-cpu-on-workers`
**Created**: 2026-12-13
**Status**: Investigation, not started
**Input**: User description: "Include a spec in the portfolio project and open the PR, to check this
later: we need a sweep to understand how to improve CPU use."

## Context

The portfolio runs on Cloudflare Workers through OpenNext (`wrangler.jsonc`, `open-next.config.ts`)
and shares one Cloudflare account, and one Workers Paid allowance (30 million CPU ms per month),
with other projects. Its volume is small, so it is not a cost problem today. But it pays 100–180 ms
of CPU for pages and files that never change between deploys, and scanners reach the Worker.

Numbers come from Workers Logs for `portfolio` (7 days to 2026-12-13, grouped by URL, average and
p99 of `$workers.cpuTimeMs`). The dashboard list showed a median of ~131 ms per request over the
last 24 hours. Workers Logs counts are sampled, so read them as proportions.

| URL | Requests (7 d) | CPU avg | CPU p99 |
|---|---|---|---|
| `https://devsimoes.com/` | 192 | 179 ms | 505 ms |
| `https://www.devsimoes.com/` | 108 | 152 ms | 481 ms |
| `http://www.devsimoes.com/` | 11 | 169 ms | 517 ms |
| `/favicon.ico` | 18 | 134 ms | 304 ms |
| `/apple-icon.png` | 14 | 108 ms | 187 ms |
| `/robots.txt` | 14 | 167 ms | 416 ms |
| `/.well-known/security.txt` | 14 | 163 ms | 231 ms |
| `/.env`, `/.env.*`, `/.git/config`, `/config.json`, `/laravel/.env` (scanners) | 10–20 each | 13–109 ms | 25–327 ms |

## Findings

1. **The home page is rendered on every request (~150–180 ms).** `open-next.config.ts` calls
   `defineCloudflareConfig()` with no incremental cache, so a page that could be static has no store
   to be served from. Confirm with `next build` output whether `/` is static (○) or dynamic (ƒ).
2. **Icons and missing files cost a render** (100–170 ms each). `apple-icon.png` and `icon.png`
   live in `src/app/` as metadata files, served through the Worker. `favicon.ico`, `robots.txt` and
   `.well-known/security.txt` do not exist, so every request for them renders the Next.js 404.
3. **`www` and the apex both render.** `www.devsimoes.com` could redirect to `devsimoes.com` at the
   edge (Redirect Rule) instead of rendering twice.
4. **Scanners reach the Worker** and render the Next.js 404 (13–109 ms each).

## What to do (in order of effect)

- [ ] Make `/` static and serve it without the Worker: check why it is dynamic (request headers,
      cookies, the chat route), and add an incremental cache (R2 or static assets) in
      `open-next.config.ts` if needed.
- [ ] Add `favicon.ico`, `robots.txt` and `.well-known/security.txt` to `public/`, and move
      `apple-icon.png` and `icon.png` there too, so all of them are served from `.open-next/assets`
      without the Worker.
- [ ] Redirect `www` to the apex with a Redirect Rule.
- [ ] Block scanner paths (`.env`, `.git`, `.php`, `wp-`, `laravel`) with a WAF custom rule before
      the Worker.
- [ ] Leave `/api/chat` dynamic. It is the one route that needs the Worker. Measure it separately.

## Success criteria

- Home page, icons and `robots.txt` no longer appear as Worker invocations in Workers Logs, or cost
  under 10 ms each.
- Scanner requests no longer reach the Worker.
- The site looks and behaves the same, chat included.

## Out of scope

- Changes to the chat feature or the AI provider.
