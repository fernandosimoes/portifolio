# Tasks: CPU Time on Workers

**Input**: Design documents from `/specs/002-cpu-on-workers/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/http-responses.md, quickstart.md

**Tests**: The spec asks for no automated tests. Verification is by build output and response headers
(`contracts/http-responses.md`), plus a Workers Logs comparison after 7 days.

**Organization**: The spec has no user stories; its "What to do" items are used as stories, in order
of effect:

- **US1 (P1)**: Home page served from the prerendered cache (research R1)
- **US2 (P2)**: Icons and well-known files served without a render (R2)
- **US3 (P3)**: `www` redirects to the apex at the edge (R3)
- **US4 (P3)**: Scanner paths blocked at the edge (R4)

`/api/chat` stays dynamic and is not changed by any task.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which story the task belongs to

---

## Phase 1: Setup

- [x] T001 Record the baseline: save `curl -sI` headers for `/`, `/favicon.ico`, `/robots.txt`, `/apple-icon.png`, `/.well-known/security.txt`, `/.env` and `https://www.devsimoes.com/` from production, and the `<head>` icon tags of `https://devsimoes.com/`, to compare against later (no file committed)

---

## Phase 2: Foundational

No shared prerequisites: each story touches its own files or its own Cloudflare rule.

---

## Phase 3: User Story 1 - Home page from the prerendered cache (Priority: P1) 🎯 MVP

**Goal**: `/` is answered from OpenNext's static assets incremental cache instead of being rendered.

**Independent Test**: After `npm run preview`, `curl -sI http://localhost:8787/` shows
`x-nextjs-cache: HIT`; after deploy, the same on `https://devsimoes.com/`.

- [x] T002 [US1] Set `incrementalCache: staticAssetsIncrementalCache` (import from `@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache`) in `open-next.config.ts`
- [x] T003 [US1] Run `npx opennextjs-cloudflare build` and confirm `/` and `/_not-found` are still `○` and `.open-next/cache/**/index.cache` exists
- [x] T004 [US1] Run `npm run preview` and confirm `/` answers `x-nextjs-cache: HIT` and an unknown path answers 404, per `specs/002-cpu-on-workers/contracts/http-responses.md`

**Checkpoint**: US1 alone already removes the render from ~70% of requests.

---

## Phase 4: User Story 2 - Icons and well-known files without a render (Priority: P2)

**Goal**: `favicon.ico`, `robots.txt`, `apple-icon.png` and `icon.png` come from static assets;
`/.well-known/security.txt` comes from the prerendered cache and reads the email from `resume.ts`.

**Independent Test**: In preview, those files answer 200 without `x-opennext`; `security.txt`
answers 200 `text/plain` with `Contact: mailto:` and `x-nextjs-cache: HIT`; the home page `<head>`
keeps its icon and apple-touch-icon tags.

- [x] T005 [P] [US2] Move `src/app/apple-icon.png` to `public/apple-icon.png` and delete `src/app/icon.png` (`public/icon.png` already serves `/icon.png`)
- [x] T006 [US2] Add `icons: { icon: "/icon.png", apple: "/apple-icon.png" }` to `metadata` in `src/app/layout.tsx` (depends on T005)
- [x] T007 [P] [US2] Generate `public/favicon.ico` from `public/icon.png` (16, 32 and 48 px sizes) with `sharp`, already installed through Next.js, from a throwaway script outside the repo
- [x] T008 [P] [US2] Create `public/robots.txt` with `User-agent: *` and `Allow: /`
- [x] T009 [P] [US2] Create `src/app/.well-known/security.txt/route.ts`: `export const dynamic = "force-static"`, a `GET` returning `text/plain` with `Contact: mailto:${RESUME_DATA.contact.email}`, `Expires:` one year after build time in ISO 8601, and `Preferred-Languages: en, pt`; never reads `contact.phone`
- [x] T010 [US2] Rebuild and run `npm run preview`; check every US2 row of `specs/002-cpu-on-workers/contracts/http-responses.md` and compare the `<head>` icon tags with T001

**Checkpoint**: US1 and US2 together cover all code changes.

---

## Phase 5: User Story 3 - `www` redirect at the edge (Priority: P3)

**Goal**: `www.devsimoes.com` requests get a 301 to the apex before the Worker runs.

**Independent Test**: `curl -sI "https://www.devsimoes.com/about?x=1"` returns 301 with
`Location: https://devsimoes.com/about?x=1` and no `x-opennext`.

- [x] T011 [US3] In the Cloudflare dashboard, zone `devsimoes.com`, Rules → Redirect Rules, create Single Redirect "www to apex": `http.host eq "www.devsimoes.com"`, dynamic target `concat("https://devsimoes.com", http.request.uri.path)`, 301, preserve query string
- [x] T012 [US3] Verify `https://www.devsimoes.com/about?x=1` and `http://www.devsimoes.com/` with `curl -sI` against the contract

---

## Phase 6: User Story 4 - Scanner paths blocked at the edge (Priority: P3)

**Goal**: Requests for `.env`, `.git`, `.php`, `wp-` and `laravel` paths are blocked before the Worker.

**Independent Test**: `curl -sI https://devsimoes.com/.env` returns 403 without `x-opennext`;
`/`, `/robots.txt` and `/.well-known/security.txt` are not blocked.

- [x] T013 [US4] In the Cloudflare dashboard, zone `devsimoes.com`, Security → WAF → Custom rules, create "Block scanner paths" with action Block and the expression from `specs/002-cpu-on-workers/quickstart.md`
- [x] T014 [US4] Verify `/.env`, `/.git/config`, `/x.php`, `/wp-login.php`, `/laravel/.env` return 403, and `/`, `/robots.txt` and `/.well-known/security.txt` do not

---

## Phase 7: Polish & Cross-Cutting

- [x] T015 Run `npx tsc --noEmit` and `npm run lint`; both must be clean
- [x] T016 Compare the preview page with production at 375 px and 1280 px (no visual change expected)
- [x] T017 Check AI Crawl Control for a Cloudflare-managed `robots.txt` and note in `specs/002-cpu-on-workers/research.md` (R2) whether it calls the Worker
- [ ] T018 After the PR is merged and Workers Builds deploys, run the full check in `specs/002-cpu-on-workers/quickstart.md` section 4 against production
- [ ] T019 After 7 days, rerun the Workers Logs query from `specs/002-cpu-on-workers/spec.md` and record the per-URL CPU in the spec

---

## Dependencies & Execution Order

- **T001** first (baseline before any change in production).
- **US1** (T002–T004) and **US2** (T005–T010) are code changes; both ship in the same PR. T006 needs
  T005; T010 needs T005–T009 and T002.
- **US3** and **US4** are Cloudflare zone settings, independent of the code and of each other; they
  take effect as soon as they are saved.
- **T015–T017** before merging; **T018** after the deploy; **T019** a week later.

## Parallel Opportunities

- T005, T007, T008, T009 touch different files.
- US3 (T011–T012) and US4 (T013–T014) can be done while the code is built and previewed.

## Implementation Strategy

1. **MVP**: US1 alone (one config line) removes the render from the home page. Validate in preview.
2. Add US2, validate in preview, run T015–T017, then merge so Workers Builds deploys.
3. US3 and US4 in the dashboard, verified immediately in production.
4. T018 after the deploy and T019 after 7 days close the success criteria.

## Notes

- Rollback: revert the PR (code) or disable the rule in the dashboard (edge).
- No new npm dependency; `sharp` is only used by a throwaway script to produce `favicon.ico`.
