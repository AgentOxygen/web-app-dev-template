---
name: look
description: Check the running page in headless Chromium and actually look at it - console errors, failed requests, a screenshot of the part that changed, phone size. Use after any visual or interaction change, before saying something works, and when the user reports something looks wrong.
argument-hint: "[path or query, e.g. /?view=map]"
---

# Look at it

A change is not done until you have seen it. Tests prove logic; this proves the page.

## 1. Make sure it can run

- `curl -sf -o /dev/null http://localhost:5173/ || docker compose up -d web`
- `docker compose build -q browser` (about a second when nothing changed; build explicitly,
  because an implicit build inside `run` prints its log on stdout and breaks the JSON).

## 2. Load and screenshot

```bash
docker compose run --rm browser "http://localhost:5173/<path>" \
  --wait 'window.app.ready && window.app.idle' --shot look/desktop.png
```

Read the JSON first. Any `errors`, `failed_requests`, `nav_error` or `wait_timed_out` is the
first thing to fix, before judging the picture. A 403 from an external host is the sandbox
firewall, not the app (see CLAUDE.md, Sandbox notes).

Then open the screenshot with the Read tool and describe what you see against what was intended:
layout, text, colours from the theme, nothing clipped or overlapping, nothing blank.

## 3. Closer, and other sizes

- The part you touched, in detail: `--clip '<css selector>'`, or a playtest `screenshot` step
  with `"target": "<entity>"` and `"pad"`; `--scale 2` for fine detail.
- Phone: `--size 390x844`. Large screen when layout matters: `--size 1920x1080`.
- `--dark` if the page follows the colour scheme.
- State the URL alone cannot reach: drive it with `--eval 'window.app.dispatch({cmd: ...})'`
  (applied before the shot), or a playtest.
- Values behind the picture: `--eval 'window.app.state()'`, `--eval 'window.app.query({type: "button"})'`.

## 4. Report

What you checked (URLs, sizes), what you saw, the screenshot paths, and anything wrong. Do not
call a visual change done on the strength of a passing test alone. When something looks off but
you cannot tell why, say so and show the screenshot rather than guessing.

Performance: software GL makes absolute frame times meaningless. Compare before and after, in
orders of magnitude, with the same command.
