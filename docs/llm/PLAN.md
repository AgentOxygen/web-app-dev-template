# Plan

Read before making an architectural decision. When a decision changes, change it here in the same
commit. Sections marked TODO are filled in by `/kickoff`.

## 1. Goal

TODO: what the app is, who uses it, and what they can do with it that they cannot today. One paragraph.

## 2. Hosting and data

TODO: where it runs (GitHub Pages static / one Docker service / undecided), where its data lives
(bundled / a public bucket / a server), and the constraints that follow. For GitHub Pages: static
output only, no server code, no custom response headers (so no SharedArrayBuffer), no SPA fallback
(use `#` routes), no large data in the repo, Vite `base` = `/<repo>/` (the workflow sets it).

## 3. Stack

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| Build / dev server | Vite 8 + TypeScript 7 (strict) | Instant reload, no config to speak of | |
| UI | Plain DOM | Nothing to learn, nothing to upgrade; add a framework when panels get stateful | |
| Unit tests | Vitest, in Node | Vite-native, filters by file; logic lives outside scene code | |
| Browser tests | `tools/browser` (Playwright, real input) | `docs/llm/webapp.md` | |
| TODO | | | |

Every dependency is pinned to an exact version at least two weeks old (`/add-dependency`).

## 4. Data contract

TODO, if the app reads data it does not compute: formats, layout, units, versioning, who writes it.

## 5. Milestones

| # | Milestone | Done when | Branch | Status |
|---|---|---|---|---|
| 1 | TODO | TODO | `feature/...` | not started |

## 6. Open questions

Build with the stated default until answered; move an answered one into section 7.

| # | Question | Default |
|---|---|---|

## 7. Decisions

Dated, newest last: what was decided, why, and what was rejected.
