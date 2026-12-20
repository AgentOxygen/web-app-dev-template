---
name: data-bucket
description: Serve the app's data from a public bucket (Cloudflare R2 or S3) with a local emulator for development - layout, versioned prefixes, CORS with Range, cache headers, upload script, and how the app picks its bucket. Use when a static app needs data too large for the repo or produced by a prep pipeline.
---

# Data in a public bucket

The pattern from hydroviewer and web-view: the app is static (GitHub Pages), the data is static
files in a public bucket behind a custom domain, and a local nginx emulates the bucket in dev.

## Layout and contract

- Prep writes a complete bucket tree into `$DATA_DIR/<version>/` (outside the repo). A root
  `catalog.json` or `manifest.json` lists what exists; the app reads it first and opens nothing
  it does not name.
- **Versioned prefixes, written once:** `/v1/...`, `/v2/...`. Never overwrite a published
  version; a rebuild goes under a new prefix. Versioned objects get
  `Cache-Control: public, max-age=31536000, immutable`.
- A small `latest.json` pointer (`{"version": "v2"}`) with a short cache (`max-age=300`) lets the
  app follow new versions without a redeploy; or bake the version into the build
  (`VITE_DATA_URL=https://data.example.org/v2`) and redeploy to switch.
- Do reductions, regridding and aggregation in prep, never in the browser. Write the
  formats the page reads directly (JSON, binary arrays, Zarr chunks sized for one read each).
- Document the contract (paths, formats, units, attributes) in `docs/llm/PLAN.md` section 4.

## The app side

```ts
// src/data/config.ts: ?data= > VITE_DATA_URL > the local emulator
export const DATA_URL = new URLSearchParams(location.search).get("data") ?? import.meta.env.VITE_DATA_URL ?? "http://localhost:9000";
```

`VITE_DATA_URL` comes from `.env` in dev and from a repository variable in the Pages workflow
(`env: VITE_DATA_URL: ${{ vars.DATA_URL }}` on the build step).

## Local emulator

`tools/bucket/default.conf`:

```nginx
# Emulates the public bucket: any-origin CORS, byte ranges, ETags, no compression, no listings.
server {
  listen 9000;
  root /srv/bucket;
  gzip off; # compressed formats are compressed by their codec; Content-Encoding conflicts with Range
  location / {
    # Revalidate every time, so switching data directories is never hidden by a cached catalog.
    add_header Cache-Control "no-cache" always;
    add_header Access-Control-Allow-Origin "*" always;
    add_header Access-Control-Allow-Methods "HEAD, GET" always;
    add_header Access-Control-Allow-Headers "range" always;
    add_header Access-Control-Expose-Headers "ETag, Content-Length, Content-Range" always;
    add_header Access-Control-Max-Age 3000 always;
    if ($request_method = OPTIONS) { return 204; }
    try_files $uri =404;
  }
}
```

`compose.yaml`:

```yaml
  data:
    image: nginx:1.29-alpine        # pin an exact tag at least two weeks old
    ports: ["9000:9000"]
    volumes:
      - ./tools/bucket:/etc/nginx/conf.d:ro
      - ${DATA_DIR:-./data}:/srv/bucket:ro
```

Its access log (`docker compose logs data`) shows exactly which keys a page reads: that is the
list of what must be uploaded.

## The real bucket (Cloudflare R2)

- Public access through a custom domain (the `r2.dev` URL is rate-limited; retire it).
- CORS: `GET`, `HEAD`; origins: the Pages origin and `http://localhost:5173` (hence `strictPort`);
  allowed header `Range`; exposed `Content-Range`, `Content-Length`, `ETag`.
- **Uploads run on the developer's machine**, not in the sandbox (R2 is usually firewalled there
  and the credentials stay with the developer). Write `prep/upload.sh` around `rclone copy` with
  `--header-upload` per file type (content type, cache control, `Content-Encoding: gzip` only for
  whole-file JSON, never for ranged binary), refuse to overwrite an existing version without
  `--force`, then `rclone check`, and only then switch `latest.json`. Hand the exact command to
  the user.
- The bucket's public host goes in the runtime allow list in `sandbox/webapp-dev/spec.yaml`,
  so the app can read it from the sandbox.
- After an upload, check from the sandbox: `curl -sI <url>` for status, CORS and cache headers,
  and a `look` at the deployed page.
