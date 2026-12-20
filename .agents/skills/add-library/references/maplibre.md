# MapLibre GL

Verified 2026-12-20: `maplibre-gl@6.21.0` renders headless (a GeoJSON circle layer on a local
style, 50 features via `queryRenderedFeatures`), in `vite` dev and in a production build under
`vite preview`, **once both fixes below are in**. Without them the page throws at load.

```bash
docker compose run --rm web npm install -E maplibre-gl@6.21.0
```

## Setup (both lines are required)

```ts
import * as maplibregl from "maplibre-gl";        // v6 has no default export
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

// MapLibre looks for its worker next to its own module, which Vite's optimizer moves (dev: a
// 504 "Worker failed to load"); point it at a URL Vite serves and copies into the build.
maplibregl.setWorkerUrl(workerUrl);

const map = new maplibregl.Map({ container: el, style, center: [0, 0], zoom: 1 });
if (import.meta.env.DEV) (window as any).map = map; // for --eval in browser checks
```

Named imports work too: `import { Map, Popup, setWorkerUrl, type StyleSpecification } from "maplibre-gl"`.

## Gotchas (from web-view)

- **Idle:** `addIdleCheck(() => map.loaded() && !map.isMoving())`; wait for `map.once("idle")`
  after adding layers before reading or screenshotting.
- **Tiles and styles come from outside**: in the sandbox, each tile or style host must be allowed
  by the firewall (blocked ones look like CORS errors in the page; `curl` shows the 403). Add
  each host to the runtime allow list in `sandbox/webapp-dev/spec.yaml`. Keep a
  local style (background + GeoJSON layers) for tests, so playtests do not depend on the network.
- **Bucket CORS names the dev origin**: keep `strictPort` on 5173 (Vite would silently move to
  5174 and every request would fail CORS).
- **Timing a view**: tile caches warm up, so time with a place not opened before in that page.
- **Map PNG export**: build the image from the map canvas plus your own legend drawing; the
  canvas needs a redraw in the same task (or `preserveDrawingBuffer: true` on the map, at a cost).
- **Entities**: features are not DOM. Register the map canvas (`map:canvas`) and click by
  fraction (`"at": {"fx", "fy"}`), or register projected bounds of the things that matter
  (`map.project([lon, lat])`).
- Size: about 296 kB gzip plus the worker. Load it with `await import()` if only one view uses it.
