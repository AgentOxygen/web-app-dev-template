# Svelte 5 (plain Svelte, not SvelteKit)

Verified 2026-12-20: `svelte@5.60.2` + `@sveltejs/vite-plugin-svelte@7.3.3` build and run
(runes, `mount`, `flushSync`). **Type checking needs TypeScript 6**: `svelte-check@4.7.9`
accepts TypeScript 5-6 only, and the first release accepting 7 (4.8.1, which needs 7.1+) was
less than two weeks old. Re-check with `pick-version.mjs svelte-check`; once a release accepting
TypeScript 7 is two weeks old, prefer it over the downgrade.

```bash
docker compose run --rm web npm install -E svelte@5.60.2
docker compose run --rm web npm install -E -D @sveltejs/vite-plugin-svelte@7.3.3 svelte-check@4.7.9 @tsconfig/svelte@5.0.9 typescript@6.0.3
```

## Setup

`vite.config.ts`: `import { svelte } from "@sveltejs/vite-plugin-svelte";` and `plugins: [svelte()]`.

`tsconfig.json`:

```json
{ "extends": "@tsconfig/svelte/tsconfig.json",
  "compilerOptions": { "target": "ES2022", "types": ["vite/client"], "strict": true },
  "include": ["src/**/*.ts", "src/**/*.svelte"] }
```

`package.json`: `"check": "svelte-check --tsconfig ./tsconfig.json"`, and keep `"build": "vite build"`
(tsc cannot read `.svelte`; CI runs `check` separately).

`main.ts`: `mount(App, { target: document.querySelector("#app")! })`.

## Rules (from hydroviewer)

- **Renderers stay framework-agnostic.** three, Pixi, MapLibre and Plot code lives in plain
  modules (`mount(el, state) -> { update, destroy }`) that never import Svelte; one small
  `ViewportHost.svelte` hosts them. The bus, entities and tests then work the same as without Svelte.
- **Typed arrays and big objects in `$state.raw`** (or outside state): deep reactivity proxies
  every element.
- Shared state is one module of `$state` (`state/shared.svelte.ts`); no store library.
- **Commands still go through the bus**: a component's `onclick` dispatches; the command
  changes the shared state; Svelte redraws. `data-app` attributes on interactive elements.
- No router: GitHub Pages has no SPA fallback. A view is a `#` fragment or a query parameter.
- No component library; native elements (`<dialog>`, `<details>`, `<input type="range">`) styled
  from the theme's CSS variables.
- After a `git checkout` or branch switch, `docker compose restart web` (seen: Vite kept a CSS
  file from mid-switch and every panel lost its background).
