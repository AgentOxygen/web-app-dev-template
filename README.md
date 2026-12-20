# web-app-dev-template

A starting point for interactive web apps built with a coding agent: a Vite + TypeScript webapp
that runs entirely in Docker, a headless browser that checks and playtests it with real input,
and the rules and skills that make an agent work the way these projects have settled on. The
rules are in `AGENTS.md` and the skills in the open Agent Skills format, so they work with Claude
Code and with other agents, including ones running local models.

It distils four projects (hydroviewer, web-view, panam-game, WildKings). `docs/TEMPLATE.md`
says what came from where, what was rejected, and what was measured.

## Start a project

1. On GitHub: **Use this template** > Create a new repository. Clone it.
2. With [Docker Sandboxes](https://docs.docker.com/ai/sandboxes/): `sbx env plan`, then
   `sbx env run` from the clone. The sandbox comes up with the egress the loop needs, port 5173
   published to your host, and `scripts/sandbox-setup.sh` run. Without sbx, run
   `scripts/sandbox-setup.sh` once yourself.
3. Open your agent in it and ask it to run the `kickoff` skill (in Claude Code: `/kickoff`,
   optionally with a sentence on what the app is). It asks a few questions, names the project,
   writes `docs/llm/PLAN.md`, sets up `.env`, adds the libraries you pick, and proves the whole
   loop works before you build anything.

Needs only Docker (with Compose). Nothing else is installed on the host.

## Run it

```bash
scripts/sandbox-setup.sh                   # once: .env, git hooks, browser image, dev server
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
| `AGENTS.md` | Rules and commands for any agent: review and git, code, tests, looking at results, containers, sandbox; and the skills index |
| `.agents/skills/` | `kickoff`, `feature`, `look`, `playtest`, `handover`, `add-dependency`, `add-library`, `add-tool`, `data-bucket` (Agent Skills format, checked by `scripts/skills.sh`) |
| `CLAUDE.md`, `.claude/` | Claude Code's adapter: imports `AGENTS.md`, links `.claude/skills` to `.agents/skills`, pre-approves the dev-loop commands, asks before `git push` |
| `sbxenv.yaml`, `sandbox/` | Docker Sandbox environment (`sbx env run`) and its kit: egress allow list, port 5173, a startup hook running `sandbox-setup.sh` |
| `scripts/` | `check-all.sh` (the full suite), `look.sh` (a page check in one command), `skills.sh`, `sandbox-setup.sh` (first-start setup, idempotent) |
| `.githooks/` | pre-commit: type check, unit tests, skills check (`git config core.hooksPath .githooks`) |
| `compose.yaml` | `web` (Vite), `test` (vitest), `browser` (Playwright); `deps` keeps `node_modules` in step with the lockfile |
| `webapp/` | The app: command bus (`bus.ts`), the `window.app` hooks for the browser tool, `theme.ts`, a placeholder counter, a smoke playtest |
| `tools/browser/` | One-shot page checks and JSON playtests (`cli.mjs`), with its own tests |
| `docs/llm/` | `PLAN.md` (filled by the `kickoff` skill), `webapp.md` (the bus, the `window.app` contract, the playtest step reference) |
| `.github/workflows/` | `ci.yml` (check, test, build, skills, playtests); `pages.yml` (deploys to GitHub Pages once `DEPLOY_PAGES=true`) |

## How work goes

The `feature` skill: a branch, tests first, the change, a screenshot that was actually looked
at, a pause for review with a clickable URL, a commit when approved, the full suite
(`scripts/check-all.sh`), a `--no-ff` merge when approved. The `handover` skill at the end of a
session writes `RESUME.md` for the next one.

## Other agents

- **Rules:** agents that read `AGENTS.md` (Codex, Cursor, opencode, Copilot, Gemini CLI with
  its context file set to `AGENTS.md`, ...) get the same rules as Claude Code.
- **Skills:** agents that load Agent Skills from `.agents/skills` use them directly. For another
  directory (Copilot: `.github/skills`), add a symlink like `.claude/skills` and extend the
  check in `scripts/skills.py`. Agents without skills follow the index in `AGENTS.md`, which
  tells them which `SKILL.md` to read before which task.
- **Models without image input** check pages with `scripts/look.sh <path> --text` (the
  accessibility tree) and playtest assertions; what a canvas draws needs a model that can see.
- **Hard rules** that must hold whatever the agent are in the pre-commit hook and CI, not in
  prose.
