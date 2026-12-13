# Contract: HTTP responses after 002

What each public URL must return once the feature ships. `quickstart.md` checks every row.

| Request | Status | Required headers | Must NOT have |
|---|---|---|---|
| `GET https://devsimoes.com/` | 200 `text/html` | `x-nextjs-cache: HIT` | `x-nextjs-cache: MISS` |
| `GET https://www.devsimoes.com/about?x=1` | 301 | `Location: https://devsimoes.com/about?x=1` | `x-opennext` |
| `GET http://www.devsimoes.com/` | 301 → 301 | `Location: https://www.devsimoes.com/` (Always Use HTTPS), then `Location: https://devsimoes.com/` | `x-opennext` on either hop |
| `GET http://devsimoes.com/` | 301 | `Location: https://devsimoes.com/` (Always Use HTTPS) | `x-opennext` |
| `GET /favicon.ico` | 200 `image/x-icon` or `image/vnd.microsoft.icon` | — | `x-opennext` |
| `GET /robots.txt` | 200 `text/plain` | — | `x-opennext` |
| `GET /apple-icon.png`, `/icon.png` | 200 `image/png` | — | `x-opennext` |
| `GET /.well-known/security.txt` | 200 `text/plain` | `x-nextjs-cache: HIT`; body has `Contact: mailto:` with the email from `resume.ts` | phone number |
| `GET /.env`, `/.git/config`, `/x.php`, `/wp-login.php`, `/laravel/.env` | 403 | — | `x-opennext` |
| `GET /does-not-exist` | 404 `text/html` | — | — |
| `POST /api/chat` | unchanged from today | — | — |

The HTML of `/` must be byte-for-byte the same page as before, apart from build IDs and hashed asset
names, and must keep the same `<link rel="icon">` and `<link rel="apple-touch-icon">` tags.
