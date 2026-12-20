---
name: kickoff
description: One-time setup of a new repository made from web-app-dev-template - asks what the app is, names it, writes the plan, sets up the environment and hosting, adds the chosen libraries, and proves the development loop works. Use only when the user asks to kick off or set up the project; never on your own initiative, and never in a project that is already set up.
---

# Kickoff

Turn a fresh copy of the template into this project's starting point. Finish with a working,
verified loop and a written plan, so the first feature starts on solid ground.

## 0. Is this a fresh copy?

Kickoff runs once. The project is already set up when the Goal in `docs/llm/PLAN.md` (section 1)
no longer starts with `TODO`. Then do not start over: say it is set up, list the steps below
that could be redone, and stop until the user names which ones.

## 1. Ask (one round)

Use what the user already said and ask only for the rest, in one message (with a structured
multiple-choice question tool if your agent has one):

- **Name** and **one-sentence purpose**: who uses it and for what.
- **Hosting**: GitHub Pages (static; the default for viewers and tools) / one Docker service (a
  server holds state, e.g. a multiplayer game) / undecided (build static first).
- **Rendering** (multi-select): plain DOM only / three.js (3D, globes, custom shaders) / PixiJS
  (2D canvas, many sprites, boards) / MapLibre (geographic maps, tiles) / Observable Plot (charts).
- **UI framework**: plain DOM (default) / Svelte 5 (stateful panels; pins TypeScript 6, see
  `add-library/references/svelte.md`).
- **Data**: none / bundled with the app / a public bucket (the `data-bucket` skill) / a server / generated
  by a Python step (the `add-tool` skill).

## 2. Environment

1. `scripts/sandbox-setup.sh`: `.env` with this user's `HOST_UID`/`HOST_GID`, the pre-commit
   hook, the sandbox proxy's CA for image builds, the browser image (3.7 GB the first time; check
   `df -h /var/lib/docker` first) and the dev server. In a sandbox made with `sbx env run` it has
   already run at start: read `.cache/sandbox-setup.log` instead, and run it again only if that
   shows a failure.
2. If the app has generated data, set `DATA_DIR` in `.env` to a directory **outside the repo**
   (ask; on a machine whose home is snapshotted, a Downloads folder such as
   `~/Downloads/<name>-data`) and create it.
3. If the app reaches hosts of its own (tiles, a bucket, an API), add them to the runtime allow
   list in `sandbox/webapp-dev/spec.yaml`.

## 3. Name it

- `AGENTS.md`: replace the `# PROJECT_NAME` title and the comment block under it with the name
  and two or three sentences: what it is, for whom, where it runs, where its data comes from.
- `README.md`: name, one paragraph, the "Run it" commands; drop the template's text.
- `webapp/index.html` `<title>`, `webapp/package.json` `name`.

## 4. Plan

Fill `docs/llm/PLAN.md` sections 1-4 from the answers, with a **Why** and a **Rejected** for each
stack row you add (one line each). Section 5 gets the first milestone only: the smallest thing a
user can look at (a globe with real terrain, a board with one piece, a map with one layer).
Record today's choices in section 7, dated.

## 5. Hosting

- **GitHub Pages:** `.github/workflows/pages.yml` deploys `main` when the repository variable
  `DEPLOY_PAGES` is `true`. Tell the user to set it (Settings > Secrets and variables > Actions >
  Variables) and Settings > Pages > Source: GitHub Actions. Add a `#`-route or query-string
  scheme if the app has views (Pages has no SPA fallback).
- **One Docker service:** follow the `add-tool` skill ("Production image") when the server exists; until
  then the dev stack is enough. Leave `DEPLOY_PAGES` unset.

## 6. Libraries

For each library chosen, follow the `add-library` skill (it reads the recipe, pins the version and
proves it renders headless). Propose the versions in one message and install after approval.

## 7. Prove the loop

```bash
scripts/check-all.sh                       # every check, PASS/FAIL with timings
scripts/look.sh / --shot kickoff.png       # the page, with a screenshot
```

Report the PASS/FAIL lines and look at the screenshot. Then edit a visible string in `webapp/src/main.ts`, confirm
`docker compose logs web` shows the reload, and revert it.

## 8. Hand over

Show the diff summary and the URL `http://localhost:5173/`. If the sandbox was not made with
`sbx env run`, add the line the user runs on their host to see it:
`sbx ports $SANDBOX_NAME --publish 5173:5173` (print the actual name). If the kit changed, say
the sandbox must be recreated for it to apply (`sbx env plan`, `sbx env rm`, `sbx env run`). Ask before the
first commit ("Set up <name> from web-app-dev-template"). The counter in `main.ts` stays until
the first feature replaces it.
