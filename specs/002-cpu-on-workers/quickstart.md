# Quickstart: CPU Time on Workers

**Feature**: 002-cpu-on-workers

## 1. Code changes (repository)

1. `open-next.config.ts`:

   ```ts
   import { defineCloudflareConfig } from "@opennextjs/cloudflare";
   import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

   export default defineCloudflareConfig({
     incrementalCache: staticAssetsIncrementalCache,
   });
   ```

2. Move `src/app/apple-icon.png` to `public/apple-icon.png`; delete `src/app/icon.png` (`public/icon.png`
   already serves it). Add `icons` to `metadata` in `src/app/layout.tsx`:
   `icons: { icon: "/icon.png", apple: "/apple-icon.png" }`.
3. Add `public/favicon.ico` (generated from `public/icon.png`) and `public/robots.txt`.
4. Add `src/app/.well-known/security.txt/route.ts` with `export const dynamic = "force-static"`,
   returning `Contact: mailto:${RESUME_DATA.contact.email}` and an `Expires:` one year after build.

## 2. Local check (before the PR)

```powershell
npx tsc --noEmit
```

```powershell
npm run lint
```

```powershell
npm run preview
```

With the preview running, check the `.open-next/cache` entries exist and that `/` answers
`x-nextjs-cache: HIT` (the preview populates the local cache), and compare the page at 375 px and
1280 px with production.

## 3. Edge rules (Cloudflare dashboard, zone `devsimoes.com`)

- **Rules → Redirect Rules → Single Redirect** "www to apex":
  when `http.host eq "www.devsimoes.com"`, dynamic redirect to
  `concat("https://devsimoes.com", http.request.uri.path)`, status 301, preserve query string.
- **Security → WAF → Custom rules** "Block scanner paths", action Block:

  ```text
  (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or
  (http.request.uri.path contains "wp-") or (http.request.uri.path contains "laravel") or
  (ends_with(http.request.uri.path, ".php"))
  ```

- **AI Crawl Control**: check whether Cloudflare manages `robots.txt`; if so, make sure it serves the
  file from `public/` and does not call the Worker.

## 4. Verify in production (after the merge deploys)

```powershell
foreach ($p in "/", "/favicon.ico", "/robots.txt", "/apple-icon.png", "/.well-known/security.txt", "/.env", "/x.php") { Write-Output "== $p"; curl.exe -sI "https://devsimoes.com$p" | Select-String "HTTP/|x-nextjs-cache|x-opennext|location" }
```

```powershell
curl.exe -sI "https://www.devsimoes.com/about?x=1" | Select-String "HTTP/|location|x-opennext"
```

Every row must match `contracts/http-responses.md`. After 7 days, rerun the Workers Logs query from
`spec.md` and compare per-URL CPU.

## Rollback

- Code: revert the PR; the next push to `main` redeploys.
- Edge: disable the Redirect Rule or the WAF rule in the dashboard.
