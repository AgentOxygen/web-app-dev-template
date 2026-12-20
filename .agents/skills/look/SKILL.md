---
name: look
description: Check the running page in headless Chromium and actually look at it - console errors, failed requests, a screenshot of the part that changed, phone size. Use after any visual or interaction change, before saying something works, and when the user reports something looks wrong.
---

# Look at it

A change is not done until you have seen it. Tests prove logic; this proves the page.

## 1. Load and screenshot

```bash
scripts/look.sh '/<path>' --shot look/desktop.png
```

It starts the dev server and builds the browser image if needed, waits until the page is ready
and idle, and prints one JSON line. Extra options go to the browser tool
(`docs/llm/webapp.md`).

Read the JSON first. Any `errors`, `failed_requests`, `nav_error` or `wait_timed_out` is the
first thing to fix, before judging the picture. A 403 from an external host is the sandbox
firewall, not the app (see AGENTS.md, Sandbox notes).

Then open the screenshot image and describe what you see against what was intended:
layout, text, colours from the theme, nothing clipped or overlapping, nothing blank.

**Without image input**, add `--text` and check the accessibility tree instead (text, controls,
their states), plus `--eval 'window.app.state()'`. Neither shows what a canvas draws or how the
page looks: say plainly that the visual check was not done, and leave the screenshot path for
the user.

## 2. Closer, and other sizes

- The part you touched, in detail: `--clip '<css selector>'`, or a playtest `screenshot` step
  with `"target": "<entity>"` and `"pad"`; `--scale 2` for fine detail.
- Phone: `--size 390x844`. Large screen when layout matters: `--size 1920x1080`.
- `--dark` if the page follows the colour scheme.
- State the URL alone cannot reach: drive it with `--eval 'window.app.dispatch({cmd: ...})'`
  (applied before the shot), or a playtest.
- Values behind the picture: `--eval 'window.app.state()'`, `--eval 'window.app.query({type: "button"})'`.

## 3. Report

What you checked (URLs, sizes), what you saw, the screenshot paths, and anything wrong. Do not
call a visual change done on the strength of a passing test alone. When something looks off but
you cannot tell why, say so and show the screenshot rather than guessing.

Performance: software GL makes absolute frame times meaningless. Compare before and after, in
orders of magnitude, with the same command.
