# PixiJS 8

Verified 2026-12-20: `pixi.js@8.23.0`, `preference: "webgl"`, renders headless (300 shapes,
text, about 3 ms per frame in software GL). Pixi splits itself into chunks; nothing to configure.

```bash
docker compose run --rm web npm install -E pixi.js@8.23.0
```

## Setup

```ts
import { Application } from "pixi.js";

const app = new Application();
await app.init({ resizeTo: window, background: theme.bg, antialias: false, preference: "webgl", autoStart: false });
el.append(app.canvas);
// Render on demand instead of the ticker running for ever:
const draw = () => app.renderer.render(app.stage);
```

## Gotchas (from panam-game)

- **A canvas has no DOM to query.** Every widget registers an entity with its frame in CSS
  pixels (`register("button:start", () => frame)`), including its clip if it sits in a scroll
  pane. Playtests click through these.
- **Rebuild-on-change.** If a store change rebuilds the scene, batch it to one frame and hold it
  off while a pointer is down. Anything mid-animation (a drag, a toast, a pulse) must live in the
  store and be drawn from the clock (`Date.now() - t0`), or the rebuild drops it. A screenshot
  straight after a command can catch the blank frame: wait for `idle`.
- **The ticker.** `app.ticker` keeps rendering every frame for ever. Stop it and render on
  demand; anything that animates on its own requests frames only while it moves.
- **SVG import is limited:** it does not inherit `fill="none"` from a group, warns on `<title>`,
  and ignores gradients and `<use>`. Keep every attribute on the element and use flat colours.
- **Software GL cost.** MSAA off where there is no GPU, few stencil masks, batch icons into one
  texture, `BitmapText` for fixed labels, and art pre-drawn into textures.
- **Crisp text at fractional display scales:** set `resolution` to `devicePixelRatio` on text.
- **Images with EXIF orientation:** Chromium applies it even with
  `createImageBitmap(..., {imageOrientation: "none"})`. Strip or reset the tag at build time if
  data is measured on the raw pixels.
- HTML over or under the canvas is fine for text inputs and tickers; keep them entities too.
