# Why the template is the way it is

Written 2026-12-20 from a review of four projects and a probe of every piece of the loop in a
sandbox (Linux, Docker 29.9, Compose 5.6, 24 CPUs, no GPU). Delete this file in a project if it
gets in the way; it is about the template, not the app.

## The four projects

| | hydroviewer | web-view | panam-game | WildKings |
|---|---|---|---|---|
| What | Climate ensembles on globes | Glacier termini on a map | Board game, multiplayer | Betting game on a generated planet |
| UI | Svelte 5 + three.js + Plot | Plain TS + MapLibre | Plain JS + PixiJS 8 | Plain TS + three.js |
| Hosting | GitHub Pages + R2 bucket | GitHub Pages + R2 + a Worker | One Docker service | Not yet (mock API) |
| Node in dev | Docker, deps baked in image | Host npm | Docker, deps baked, mount check | Docker, stock image, deps in mount |
| Unit tests | `node --test` | Vitest | `node --test` | Vitest |
| Browser tool | Node + Playwright: page report | Python + CDP + apt Chrome | Python + Playwright: JSON playtests | Same as panam, drifted (about 140 lines) |
| Python | Docker, pip pins | Host, uv | Docker per tool, pins | Docker, one deps image, code from mount |

The same rules appear in all four CLAUDE.md files, written four times: never commit without
approval; a branch per feature merged with `--no-ff`; simple first; reuse before adding a
dependency; exact pins at least two weeks old; targeted tests while working and the full suite
before a merge; look at a screenshot after any visual change; colours only in a theme file;
every interaction a command and every clickable thing an entity (the two games); data outside
the repo; pause with a clickable URL. The template writes them once.

## Choices, and what lost

| Choice | From | Rejected, and why |
|---|---|---|
| Stock `node` image, `node_modules` in the mount, a `deps` service runs `npm install` first | WildKings | Deps baked into the image (hydroviewer, panam): a rebuild per dependency change, no `node_modules` for the editor's TypeScript, and panam needed a guard script against a host `node_modules` shadowing it |
| Node 26 (Active LTS, end of life April 2029) | — | Node 22 (all four projects): end of life April 2027 |
| Vitest | web-view, WildKings | `node --test`: no dependency, but needs `.ts` extensions in imports and does not read the Vite config |
| TypeScript 7 | web-view, WildKings | TypeScript 6 (hydroviewer), kept only for Svelte (svelte-check, below) |
| One browser tool in Node (`cli.mjs`: page report and playtests) | hydroviewer's report + panam/WildKings' playtest runner | Two languages and two images; web-view's apt-installed Chrome (apt is blocked in some sandboxes) |
| `window.app` contract, `data-app` entities, a bus with a log | WildKings (`window.wk`), from panam (`window.panam`) | Raw coordinates or CSS selectors in tests: they cannot prove a handler ran |
| No long-lived browser server (`wd`) | — | WildKings measured about 3 s per shot; here a one-shot check takes 1.8 s and a playtest 1.4 s, so the server's complexity no longer pays |
| Host networking for the browser | WildKings, web-view | Compose service names (hydroviewer, panam): needs `allowedHosts`, and URLs differ from the user's (`web:5173` vs `localhost:5173`), so playtests had to be rewritten with `sed` |
| Python: one `pyproject.toml` + `uv.lock` per image, code from the mount | uv from web-view, the image shape from WildKings | Bare `pip install x==y` pins (transitive dependencies float); script baked into the image (panam: a rebuild per edit) |
| Pages workflow off until `DEPLOY_PAGES=true`; CI runs playtests in the same containers | hydroviewer, web-view | Always on: a red X in every repo that is not a static site |
| Project state out of CLAUDE.md (plan + RESUME.md) | web-view, WildKings | hydroviewer's 460-line CLAUDE.md, most of it a description of the current UI that every session pays to read |

## Measured in the probe (2026-12-20)

| Step | Time |
|---|---|
| `docker compose up -d web`, cold (fresh `npm install`) to first 200 | 3.6 s |
| same, warm (`npm install` is a no-op) | 1.2 s |
| `docker compose run --rm test` | 1.4 s |
| `npm run check` (TypeScript 7) / `npm run build` | 1.0 s / 1.1 s |
| `docker compose build browser` (base image cached) | 14 s |
| One-shot page check with screenshot / smoke playtest | 1.8 s / 1.4 s |
| Browser tool's own tests (7) | 8 s |
| Python tool: `uv lock` / build / one run | 2 s / seconds / 0.4 s |

Verified to work: file events through the bind mount without polling (CSS hot-swaps in place;
a `.ts` edit reloads the page); files written by containers belong to the user; the Pages base
path; WebGL 2 with float textures in software GL; three.js, PixiJS, MapLibre, Observable Plot and
Svelte 5 rendering headless, in dev and in a production build.

## Found by the probe (now in the skills or CLAUDE.md)

- **MapLibre 6** has no default export, and its worker 504s under Vite's dependency optimizer
  until `setWorkerUrl(…worker.mjs?url)`. web-view had solved the second; it is now in the recipe.
- **svelte-check 4.7** rejects TypeScript 7; the release accepting 7.1 was five days old. Svelte
  projects pin TypeScript 6 for now (`add-library/references/svelte.md`).
- A blocked domain shows in the page as a **CORS error**, not the firewall's 403.
- `docker compose run` that builds an image implicitly prints the build log **on stdout**,
  breaking JSON output; build the browser image explicitly once.
- A module that fails to link reports a page error with an **empty stack**; the tool now always
  reports name and message (and has a test for it).
- The placeholder app first re-rendered from its click handler, so a scripted command changed
  state without redrawing. The screenshot showed it; the smoke playtest now checks the text.
- PyPI's JSON API and a first pull from ghcr.io were slow through the sandbox proxy; wheel
  downloads were fast. A silent build: `--progress plain`.

## Not in the template (add when a project needs it)

A UI framework (see `/add-library svelte`), a server (`/add-tool node`), a production image
(`/add-tool production`), a data bucket (`/data-bucket`), Cloudflare Workers (web-view's
`feedback/`, a separate `package.json` with `wrangler` and `@cloudflare/vitest-plugin`).
