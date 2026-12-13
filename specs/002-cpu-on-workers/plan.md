# Implementation Plan: CPU Time on Workers

**Branch**: `002-cpu-on-workers` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-cpu-on-workers/spec.md`

## Summary

The home page is already static at build time (`○ /`), but `open-next.config.ts` has no incremental
cache, so the Worker renders it on every request (`x-nextjs-cache: MISS` in production). The plan:
turn on OpenNext's read-only static assets incremental cache, move the remaining icons and text files
to `public/` so static assets answer them without the Worker, serve `security.txt` as a prerendered
route built from `resume.ts`, and add two zone rules in Cloudflare (a `www` → apex redirect and a WAF
block for scanner paths) so those requests never reach the Worker. `/api/chat` stays dynamic.

## Technical Context

**Language/Version**: TypeScript 5 (strict), Node.js 20+ (builds run on Workers Builds)
**Primary Dependencies**: Next.js 16.5.1 (App Router), `@opennextjs/cloudflare` 1.21.0, Wrangler 4
**Storage**: Workers static assets (`.open-next/assets`, incremental cache under `cdn-cgi/_next_cache`); no new bindings
**Testing**: `tsc --noEmit`, ESLint, `npm run preview` (local Workers runtime), header checks with `curl`, Workers Logs CPU per URL
**Target Platform**: Cloudflare Workers (Worker `portfolio`, custom domains `devsimoes.com` and `www.devsimoes.com`), Free zone plan
**Project Type**: Web application (single Next.js project)
**Performance Goals**: `/`, icons, `robots.txt` and `security.txt` at under 10 ms CPU or no Worker invocation; scanner and `www` requests at zero Worker invocations
**Constraints**: Same page and behaviour, chat included; no personal data outside `resume.ts`; no new npm dependencies; edge rules within Free plan limits (5 WAF custom rules, 10 redirect rules)
**Scale/Scope**: ~400 requests a week; 4 files moved or added, 2 source files changed, 1 route added, 2 dashboard rules

No NEEDS CLARIFICATION items remain; see [research.md](./research.md).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. TypeScript-First | `open-next.config.ts` and the new `route.ts` are TypeScript; no `any` | PASS |
| II. Terminal Visual Identity | No UI change; icons and page markup stay the same | PASS |
| III. Performance & Server-First | Serves the existing prerendered output instead of re-rendering; no new `"use client"`; Lighthouse unaffected or better | PASS |
| IV. Accessibility | No interactive element changes | PASS (N/A) |
| V. Mobile-Responsive | No layout change; visual check at 375 px and 1280 px | PASS |
| VI. Single Source of Truth | `security.txt` email read from `RESUME_DATA.contact.email`; nothing personal in `public/`; phone never used | PASS |
| VII. Responsible AI | `/api/chat` untouched | PASS (N/A) |
| Technology Standards | No new dependency; OpenNext and Wrangler already in `package.json` | PASS |
| Quality gates | tsc, lint, 375/1280 px visual check; a11y scan not needed (no UI change) | PASS |

**Post-design re-check (after Phase 1)**: PASS. The design keeps every change in config, `public/`
and one server route; no principle is touched.

## Project Structure

### Documentation (this feature)

```text
specs/002-cpu-on-workers/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0: R1–R6 decisions
├── data-model.md        # Phase 1: which layer answers each request
├── quickstart.md        # Phase 1: changes, edge rules, verification
├── contracts/
│   └── http-responses.md
└── tasks.md             # Phase 2 (/speckit.tasks, not created here)
```

### Source Code (repository root)

```text
open-next.config.ts                    # add staticAssetsIncrementalCache
public/
├── apple-icon.png                     # moved from src/app/
├── favicon.ico                        # new, generated from icon.png
├── icon.png                           # existing; src/app/icon.png duplicate removed
└── robots.txt                         # new
src/app/
├── layout.tsx                         # metadata.icons
└── .well-known/security.txt/route.ts  # new, force-static, email from resume.ts
```

Outside the repository (Cloudflare dashboard, zone `devsimoes.com`): one Single Redirect rule and one
WAF custom rule, both specified in [quickstart.md](./quickstart.md).

**Structure Decision**: Single Next.js project at the repository root, as today. No new folders
besides the `.well-known/security.txt` route.

## Delivery order

1. **Cache** (`open-next.config.ts`): the largest effect (home page, ~70% of requests). Ship alone
   first and confirm `x-nextjs-cache: HIT` in production.
2. **Static files** (`public/`, `layout.tsx`, `security.txt` route).
3. **Edge rules** (dashboard): independent of the code; can be done any time and rolled back by
   disabling the rule.
4. **Measure** after 7 days with the Workers Logs query from the spec.

## Risks

- **Stale page after a deploy**: the cache is filled per build ID, so a deploy replaces it. Check the
  page right after the first deploy.
- **`apple-touch-icon` tag changes**: moving the icon out of `src/app/` changes how Next.js emits the
  tag. Compare the `<head>` before and after.
- **Cloudflare managed robots.txt** may still call the Worker. Check AI Crawl Control (research R2).
- **WAF false positives**: the expression matches only paths the site does not have; review WAF
  events after a week.

## Complexity Tracking

No constitution violations to justify.
