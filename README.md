# web-app-dev-template

A starting point for interactive web apps built with Claude Code: a Vite + TypeScript webapp
that runs entirely in Docker, a headless browser that checks and playtests it with real input,
and the rules and skills that make an agent work the way these projects have settled on.

It distils four projects (hydroviewer, web-view, panam-game, WildKings). `docs/TEMPLATE.md`
says what came from where, what was rejected, and what was measured.

## Start a project

1. On GitHub: **Use this template** > Create a new repository. Clone it.
2. Open Claude Code in it and run `/kickoff` (optionally with a sentence on what the app is).
   It asks a few questions, names the project, writes `docs/llm/PLAN.md`, sets up `.env`, adds
   the libraries you pick, and proves the whole loop works before you build anything.

Needs only Docker (with Compose). Nothing else is installed on the host.

## Run it

```bash
cp .env.example .env                       # then set HOST_UID/HOST_GID (id -u, id -g)
docker compose up -d web                   # http://localhost:5173, hot reload
docker compose run --rm test               # unit tests (vitest, in Node)
docker compose run --rm web npm run check  # type check
docker compose build browser               # once: headless Chromium (3.7 GB image)
docker compose run --rm browser http://localhost:5173/ --shot home.png    # errors + screenshot in .shots/
docker compose run --rm browser webapp/playtests/smoke.json               # playtest with real input
```

On Docker Desktop (Mac, Windows) set `VITE_USE_POLLING=true` in `.env`.

## What is in it

| Path | What |
|---|---|
| `CLAUDE.md` | Rules and commands for the agent: review and git, code, tests, looking at results, containers, sandbox |
| `.claude/skills/` | `/kickoff`, `/feature`, `/look`, `/playtest`, `/handover`, `/add-dependency`, `/add-library`, `/add-tool`, `/data-bucket` |
| `.claude/settings.json` | Allows the dev-loop commands without prompts; asks before `git push` |
| `compose.yaml` | `web` (Vite), `test` (vitest), `browser` (Playwright); `deps` keeps `node_modules` in step with the lockfile |
| `webapp/` | The app: command bus (`bus.ts`), the `window.app` hooks for the browser tool, `theme.ts`, a placeholder counter, a smoke playtest |
| `tools/browser/` | One-shot page checks and JSON playtests (`cli.mjs`), with its own tests |
| `docs/llm/` | `PLAN.md` (filled by `/kickoff`), `webapp.md` (the bus, the `window.app` contract, the playtest step reference) |
| `.github/workflows/` | `ci.yml` (check, test, build, playtests); `pages.yml` (deploys to GitHub Pages once `DEPLOY_PAGES=true`) |

## How work goes

`/feature <name>`: a branch, tests first, the change, a screenshot that was actually looked at,
a pause for review with a clickable URL, a commit when approved, the full suite, a `--no-ff`
merge when approved. `/handover` at the end of a session writes `RESUME.md` for the next one.
