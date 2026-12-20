---
name: playtest
description: Write or extend a JSON browser playtest that drives the page with real mouse and keyboard input and proves each input reached its handler through the bus log. Use when a feature adds or changes an interaction, when reproducing a UI bug, or when asked to test a flow in the browser.
argument-hint: "<flow to test>"
---

# Playtests

The step reference and the `window.app` contract are in `docs/llm/webapp.md`. Read it first if
you have not this session.

## Write one

File: `webapp/playtests/<area>-<what>.json` (`board-drag.json`, `map-legend.json`). Shape:

```json
{
  "url": "http://localhost:5173/?<state under test>",
  "size": "1280x800",
  "steps": [
    { "do": "wait", "for": "window.app.ready && window.app.idle" },
    { "do": "click", "target": "button:legend" },
    { "do": "expect", "log": { "cmd": "legend.toggle", "source": "ui", "result": { "ok": true } } },
    { "do": "expect", "js": "window.app.state().legendOpen === true" },
    { "do": "screenshot", "out": "map-legend-open.png", "target": "panel:legend", "pad": 24 }
  ]
}
```

Rules that keep playtests useful:

- **After every action, an `expect log`** for the command it should have caused, with
  `"source": "ui"`. That is the proof that the real input reached the handler (not just that the
  state happens to be right).
- Then an `expect js` on `window.app.state()` for the outcome. Prefer state over pixels.
- Start from a URL that puts the app in the state under test (a query parameter, a fixture, a
  seed) instead of clicking through menus to get there. If none exists, add one: it pays off in
  every later test and every review URL.
- Deterministic input: fixed seeds, fixed data, `"size"` set. No `wait ms` where a
  `wait for` condition exists.
- A `screenshot` of the part that changed, and look at it.
- The thing to click has no entity? Add one in the app (`data-app` or `register`) rather than
  clicking raw coordinates.
- Multiplayer or sharing: `"sessions": ["host", "guest"]`, `"as"` on steps, and `"save"` to pass
  a value (an invite link) from one session to the next as `{{name}}`.

## Run

```bash
docker compose run --rm browser webapp/playtests/map-legend.json       # full JSON report
docker compose run --rm browser webapp/playtests/*.json                # PASS/FAIL per script
```

A failure report names the step, its error and, for a stalled `wait`, the page's `state()`. Each
action step lists the commands it `caused`: an empty list means the input hit nothing.

## Reproducing a bug

Write the playtest that shows the bug first and see it fail; then fix; then see it pass. Keep it.
