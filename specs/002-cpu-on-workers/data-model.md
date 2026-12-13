# Data Model: CPU Time on Workers

**Feature**: 002-cpu-on-workers | **Date**: 2026-12-13

This feature adds no application data. It changes where each response is produced. The "model" is
the routing table below: for each request, which layer answers it.

## Layers (in request order)

| Order | Layer | Configured in | Costs Worker CPU |
|---|---|---|---|
| 1 | Redirect Rule | Cloudflare dashboard (zone `devsimoes.com`) | No |
| 2 | WAF custom rule | Cloudflare dashboard (zone `devsimoes.com`) | No |
| 3 | Static assets | `public/` → `.open-next/assets` (`wrangler.jsonc` `assets`) | No |
| 4 | Worker, incremental cache hit | `open-next.config.ts` → `cdn-cgi/_next_cache` | Low |
| 5 | Worker, render | Next.js route | Yes |

## Target routing

| Request | Layer today | Layer after |
|---|---|---|
| `https://www.devsimoes.com/*`, `http://www.devsimoes.com/*` | 5 | 1 (301 to apex) |
| `/.env*`, `/.git/*`, `*.php`, `*wp-*`, `*laravel*` | 5 (404 render) | 2 (403) |
| `/favicon.ico` | 5 (404 render) | 3 |
| `/robots.txt` | 5 | 3 |
| `/apple-icon.png` | 5 | 3 |
| `/icon.png`, `/favicon.png`, `/_next/static/*` | 3 | 3 |
| `/` | 5 (`x-nextjs-cache: MISS`) | 4 (`HIT`) |
| `/.well-known/security.txt` | 5 (404 render) | 4 (`HIT`, from `RESUME_DATA.contact.email`) |
| `/api/chat` | 5 | 5 (unchanged) |
| Any other unknown path | 5 (404 render) | 4 (`/_not-found` is prerendered; check it is served from the cache) |

## Rules

- No personal data in `public/`. `security.txt` reads `RESUME_DATA.contact.email`; the phone number is
  never included.
- The cache is read-only and filled at deploy. Any change to a page needs a new deploy, which every
  push to `main` already does.
