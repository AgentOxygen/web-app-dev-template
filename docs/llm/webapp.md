# The webapp and the browser tool

Reference for `webapp/` and `tools/browser/`, for a reader (human or model) who needs to drive the
page, test it or extend it. Where this and the code disagree, the code is right; fix this file.

## Layout

```
webapp/
  index.html, vite.config.ts, tsconfig.json, package.json (exact versions, lockfile committed)
  src/main.ts        boot: theme, hooks, state, commands, first render
  src/bus.ts         command bus + log: every interaction is a named command
  src/dev/hooks.ts   window.app, what tools/browser talks to
  src/theme.ts       every colour and the font (CSS gets them as --variables)
  src/**/foo.test.ts unit tests, next to their module, run in Node (vitest)
  playtests/*.json   browser playtests (real input); output in .shots/playtests/ (git-ignored)
tools/browser/       headless Chromium (Playwright image): cli.mjs, play.mjs, lib.mjs, test/
```

## Two rules that shape the code

1. **Every interaction is a bus command.** A widget's handler does not act: it calls
   `dispatch({cmd: "thing.do", ...})`. The command's handler changes state and redraws. A script
   calls `window.app.dispatch(...)` and runs the same handler; only `source` in the log differs
   (`"ui"`, `"keyboard"`, `"url"`, `"api"`). `dispatch` never throws: failures are logged as
   `{ok: false, error}`, which is still proof that the input reached a handler.
2. **Every clickable thing is an entity.** A DOM element gets `data-app="<type>:<name>"`
   (`button:save`, `textbox:seed`, `panel:legend`). Something drawn on a canvas registers its
   screen bounds: `register("globe:canvas", () => rect)` (return `null` while hidden). Without
   an entity, a playtest cannot click it.

Keep logic (geometry, rules, data shaping, state changes) in plain modules that import no DOM or
renderer, so `vitest` can test them in Node. Scene and UI code stays thin.

## The contract: `window.app`

| Member | What |
|---|---|
| `ready` | true once booted (`markReady()` at the end of `main.ts`) |
| `idle` | true when every `addIdleCheck(fn)` passes: no animation running, no load in flight. Playtests wait for it after each input |
| `head()`, `log(n)` | the bus log: entries after `n`, each `{n, kind, cmd, source, result}` |
| `query({id?, type?})` | entities: `{id, type, bounds, visibleBounds}` in CSS pixels (`visibleBounds` null when hidden or off-screen) |
| `dispatch(cmd)` | runs a command with source `"api"` |
| `state()` | a plain snapshot of app state for `expect` steps (`setStateFn`) |
| `help()` | the registered command names |

The hooks are installed in production builds too (a deployed page can be smoke-tested the same
way); they expose nothing the page's own code does not already have.

**Render on demand.** Anything that animates must keep requesting frames only while it moves and
report it through an idle check. A render loop that never stops keeps software GL busy, makes
every headless test slow and the page never idle.

## The browser tool

Build the image once with `docker compose build browser` (a first `run` builds it implicitly and
prints the build log on stdout, which breaks anything parsing the JSON). It uses host networking,
so URLs are `http://localhost:5173/` as in your own browser.

### One page: `docker compose run --rm browser URL [options]`

Prints one JSON line `{url, status, elapsed_s, errors, warnings, failed_requests, ok, evals?, shot?}`
and exits 0 only if the page loaded with no console errors and no failed requests.

| Option | |
|---|---|
| `--shot FILE` | screenshot (WebGL included) under `.shots/`; open the image and look at it |
| `--clip SELECTOR` | screenshot one element |
| `--size WxH`, `--scale N`, `--dark` | viewport (default 1280x800), device pixel ratio, dark colour scheme |
| `--wait JS` | poll until truthy, e.g. `'window.app.ready && window.app.idle'` |
| `--eval JS` | repeatable; results land in `evals` (statements need an IIFE) |
| `--settle MS` | let rendering run before the shot (default 500) |
| `--ignore REGEX` | repeatable; drop matching console messages and request URLs |
| `--text` | add `text`: the accessibility tree (headings, text, controls and their states), for a model without image input. It cannot show what a canvas draws |
| `--logs` | include info/debug console output |

### Playtests: `docker compose run --rm browser webapp/playtests/a.json [b.json ...]`

A script is `{"url", "size"?, "scale"?, "ignore"?, "sessions"?, "steps": [...]}`. Each step has a
`"do"`; every target is an entity id, resolved through `window.app.query()`, and input is real
mouse and keyboard events at its centre (or at `"at": {"fx", "fy"}`, fractions of its box).

| Step | Fields |
|---|---|
| `wait` | `{"for": "<js>"}` (a stall reports `state()`) or `{"ms": 500}` |
| `click` | `target`, `at?`, `button?`, `count?` (2 = double click) |
| `move` | `target`, `at?`, `steps?` |
| `drag` | `from` and `to` (+ `toBy: {dx, dy}`) or `by: {dx, dy}`; `hold?: ["Shift"]`, `steps?` |
| `type` | `target?` (clicked first), `text`, `clear?` |
| `press` | `key` (`"Enter"`, `"Escape"`, `"ControlOrMeta+Z"`) |
| `wheel` | `target`, `dy`, `dx?` |
| `dispatch` | `cmd` (a failure fails the step unless `mayFail`) |
| `query` | `q`: entities into the report |
| `eval` | `js`; with `"save": "name"` the value becomes `{{name}}` for later steps |
| `expect` | `{"log": {partial entry}}` (only what the last action caused, or `"since": "start"`), `{"js": "<truthy>"}`, or `{"count": {"q": {...}, "n": 3}}` |
| `screenshot` | `out` (under `--out-dir`, default `.shots/playtests/`), `clip?: {x, y, w, h}` or `target?` + `pad?` |

Any step may set `settle` (ms after idle) and `continue: true` (keep going after a failure).
`{{name}}` in a string is filled from `--var name=value` or a `save`. `"sessions": ["host", "guest"]`
opens one browser context per player (own storage), and a step runs in the one named by `"as"`.

A run fails on a failed step **and** on any console error or failed request (use `ignore` for
known noise). One script prints its whole report as JSON; several print a PASS/FAIL line each
(`--full` for the reports). Each action step lists the commands it `caused`, so the report shows
which handler a click reached.

### Things that will otherwise cost you time

- Headless Chromium draws WebGL with SwiftShader (WebGL 2 and float textures work). Frame times
  are meaningless in absolute terms: compare orders of magnitude, before and after.
- A screenshot straight after a command can catch a frame before the redraw; wait for `idle`.
- A blocked external domain shows up as a **CORS error** or `ERR_NAME_NOT_RESOLVED` in the
  page, not as the firewall's 403. `curl -s URL` from the sandbox shows the real reason.
- Vite optimizes a new dependency on first request and may reload the page once; rerun.
- For anything the CLI cannot express (downloads, `page.emulateMedia`, many-step flows), write a
  script next to `lib.mjs` (its header has the template), run it with
  `docker compose run --rm --entrypoint node browser tools/browser/<script>.mjs`, delete it afterwards.
- The tool's own tests: `docker compose run --rm --entrypoint node browser --test tools/browser/test/`
  (only after changing `tools/browser/`).
