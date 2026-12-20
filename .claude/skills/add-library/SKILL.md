---
name: add-library
description: Add one of the rendering or UI libraries used across these projects (three.js, PixiJS, MapLibre GL, Observable Plot, Svelte 5, or the small helpers html-to-image, gifenc, zarrita) with its known setup, gotchas and a headless check that it renders. Use when a feature needs 3D, a 2D canvas, a map, charts or a UI framework.
argument-hint: "three | pixi | maplibre | plot | svelte | helpers"
---

# Adding a library

1. Read the recipe: `references/<lib>.md` (`helpers.md` for html-to-image, gifenc, zarrita).
2. Pin it with `/add-dependency`. The versions in the recipes were verified on 2026-12-20;
   re-run `pick-version.mjs` and take a newer one if it is at least two weeks old.
3. Set it up as the recipe says, in its own module (`src/<area>/...`) with a
   `mount(el, state) -> { update(state), destroy() }` shape, so it stays independent of any UI
   framework and can be swapped or hosted anywhere.
4. Give what it draws an entity (`register("<type>:<name>", () => bounds)`) and an idle check, so
   playtests can click it and know when it has settled.
5. Prove it renders headless before building on it:
   ```bash
   docker compose run --rm browser http://localhost:5173/ --wait 'window.app.ready && window.app.idle' --shot lib.png
   ```
   No console errors, and look at the screenshot. Then record the library in the plan's stack
   table with why and what was rejected.

## Choosing

| Need | Use | Not |
|---|---|---|
| 3D, globes, custom shaders, instancing | three.js (plain) | globe.gl, CesiumJS, Babylon, react-three-fiber: heavier or in the way of custom rendering |
| 2D canvas with many sprites, a game board | PixiJS 8 | raw canvas once it needs batching or hit areas |
| Geographic maps, tiles, GeoJSON | MapLibre GL | Leaflet when WebGL layers or many features matter |
| Charts (lines, plumes, histograms) | Observable Plot | D3 by hand for standard charts; a second chart library |
| Stateful panels and forms | Svelte 5 (plain, not SvelteKit) | React (a runtime and a JSX build for the same result) |
| Plain pages | the DOM | anything |

Measured on 2026-12-20 (Vite 8 build, gzip): three 131 kB, Plot 92 kB, MapLibre 296 kB (+ its
worker), PixiJS loads in chunks (largest about 35 kB). Under software GL in the browser tool:
three 17 ms per frame for a textured sphere and 2000 instances, Pixi 3 ms for 300 shapes.
