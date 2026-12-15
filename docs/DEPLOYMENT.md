# Deploying the public demo

The frontend is a static site on Cloudflare Pages. It talks to a backend running with `DEMO_MODE=true`; deploy that
first, with the backend repository's own `docs/deployment.md`.

> These steps have not been run against a real deployment yet. Correct this document with whatever the first one
> teaches.

## Build settings

| Setting                | Value           |
| ---------------------- | --------------- |
| Production branch      | `main`          |
| Build command          | `npm run build` |
| Build output directory | `dist`          |
| Node version           | 22 (`.nvmrc`)   |

## Environment variables

| Variable            | Value                                                                        |
| ------------------- | ---------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | The demo backend's URL, e.g. `https://<name>.onrender.com`                   |
| `VITE_DEMO_API_KEY` | The backend's `READONLY_API_KEY`                                             |

> **Everything in a `VITE_` variable is public:** it is written into the JavaScript that every visitor downloads.
> `VITE_DEMO_API_KEY` must be the read-only key. **Never put the admin key in one.** The app refuses to open the demo
> with an admin key, but by then the key has already been published: rotate it.

Both are needed. Without the key the build is a normal one, with no demo.

- The backend's `CORS_ORIGINS` must be exactly the production origin, e.g. `https://<project>.pages.dev`, without a
  trailing slash.
- The variables are baked in at build time: changing one needs a new deployment.
- Previews of other branches are public but have another origin, so they can't call the API. That is fine.

## What the build does for the host

- `public/_headers` gives every response the security headers of the container image. A test keeps both the same.
- There is no `404.html` at the root, so Pages serves `index.html` for unknown paths and deep links work.
- `public/assets/404.html` makes a missing file under `/assets/` a real 404.

## Rotating the read-only key

1. Set the new `READONLY_API_KEY` on the backend.
2. Set the same value as `VITE_DEMO_API_KEY` in the Pages project.
3. Redeploy this app. Until then the demo says that it isn't available.

## Checklist for the deployed site

Run it from PowerShell. Every step must pass.

```powershell
$site = "https://<project>.pages.dev"
$admin = "<ADMIN_API_KEY>"
```

1. **The admin key is not in the bundle** (expect no output):

   ```powershell
   $html = curl.exe -s "$site/"
   $files = [regex]::Matches($html, '/assets/[^"]+\.js') | ForEach-Object Value
   $queue = [System.Collections.Generic.Queue[string]]::new([string[]]$files)
   $seen = @{}
   while ($queue.Count) {
     $file = $queue.Dequeue()
     if ($seen[$file]) { continue }
     $seen[$file] = $true
     $code = curl.exe -s "$site$file"
     if ("$code".Contains($admin)) { "ADMIN KEY FOUND in $file" }
     [regex]::Matches("$code", '[\w.-]+\.js') | ForEach-Object {
       if (-not $seen["/assets/$($_.Value)"]) { $queue.Enqueue("/assets/$($_.Value)") }
     }
   }
   ```

2. **Headers:** `curl.exe -sI "$site/"` shows `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and
   `Content-Security-Policy`.
3. **Deep link:** `curl.exe -s -o NUL -w "%{http_code}" "$site/events/00000000-0000-0000-0000-000000000000"` prints
   `200`.
4. **Missing asset:** the same for `"$site/assets/does-not-exist.js"` prints `404`.
5. **First visit after a sleep:** leave the backend idle for 20 minutes, open the site, choose "Try the live demo" and
   time it. The screen must explain the wait and go in by itself. Adjust the texts if the wait differs much from
   "about a minute".
6. **The three scenarios** of "Send demo webhook": each opens its event; "Fails, then recovers" ends as succeeded and
   "Ends as dead letter" as dead letter.
7. **Limit:** the 11th demo webhook within a minute says how long to wait.
8. **Phone:** the top bar fits, and the demo can be entered and used.
