# PROJECT_NAME

<!-- The kickoff skill replaces the title and this block: what the app is, who it's for, where it runs. -->
A web app made from `web-app-dev-template`. Run the `kickoff` skill to set it up.

These are the instructions for any coding agent working here (`CLAUDE.md` imports this file).
Procedures live in skills (`.agents/skills/`, listed under Skills below).

**Start here:** `docs/llm/PLAN.md` (goal, stack, milestones, open questions) before any
architectural decision, then `RESUME.md` if it exists (where the last session stopped).
`docs/llm/webapp.md` is the reference for the page, the command bus and the browser tool.

This file holds rules and commands. Project state (what is built, what is next) goes in
`docs/llm/PLAN.md` (milestones) and `RESUME.md` (handover), never here.

## Commands

Everything runs in containers; nothing is installed on the host.

```bash
docker compose up -d web                                 # dev server, http://localhost:5173 (hot reload)
docker compose run --rm test src/foo.test.ts             # unit tests for what you changed (vitest filter)
docker compose run --rm test                             # full unit suite (before a merge)
docker compose run --rm web npm run check                # type check
docker compose run --rm web npm run build                # production build into webapp/dist/
docker compose build browser                             # once, and after changing tools/browser/Dockerfile
docker compose run --rm browser http://localhost:5173/ --shot x.png [--wait 'window.app.idle']
docker compose run --rm browser webapp/playtests/*.json  # playtests with real input
docker compose logs -f web
scripts/look.sh '/?view=x' [--size 390x844] [--text]     # dev server + browser image up, then a page check
scripts/check-all.sh                                     # the full suite before a merge, PASS/FAIL per step
scripts/skills.sh                                        # validate the skills, check the index below
scripts/sandbox-setup.sh                                 # .env, git hooks, proxy CA, browser image, dev server (idempotent)
```

- The user sees the dev server at `http://localhost:5173/`. A sandbox made with `sbx env run`
  (`sbxenv.yaml`) publishes the port already. In one made otherwise, the user runs on their host
  `sbx ports <sandbox> --publish 5173:5173`: say so, with the real name filled in
  (`echo $SANDBOX_NAME`), so the line can be pasted as it is.
- After a `git checkout`, merge or branch switch: `docker compose restart web` (Vite can keep a
  file from mid-switch).
- Screenshots and playtest output land in `.shots/` (git-ignored); open the images to look at
  them. Without image input, use `--text` (the page's accessibility tree) and
  `--eval 'window.app.state()'` instead, and say that what a canvas draws went unchecked.

## Rules

### Review and git
- **Never commit without approval.** Make the change, verify it, show it, then ask. "Commit"
  covers that change only; ask again for the next one.
- One branch per feature (`feature/<name>`), merged into `main` with `git merge --no-ff` after a
  final review. Pause before every merge. Don't push unless asked.
- When pausing for review, give the **full, clickable URL** that shows the change
  (`http://localhost:5173/?...`) and the screenshot you looked at. The `feature` skill has the whole loop.
- The pre-commit hook (`.githooks/`, enabled with `git config core.hooksPath .githooks`) runs the
  type check, unit tests and skills check. Never skip it (`--no-verify`) unless the user says so.

### Code
- Simple first. Build the straightforward version; add error handling, fallbacks and generality
  only when a real case shows up. Don't build features nobody asked for.
- Reuse before writing: code in this repo, then the standard library and the platform, then a new
  dependency only after proposing it and getting approval (the `add-dependency` skill: exact
  version, at least two weeks old).
- Match the surrounding style, naming and comment density. Comments say why, not what.
- **Every interaction is a bus command; every clickable thing is an entity** (`data-app` or
  `register`). A handler only dispatches; the command changes state and redraws.
- **Colours and the font live in `webapp/src/theme.ts`** and nowhere else.
- Keep logic in plain modules with no DOM or renderer import, so it is unit-testable in Node.
- Render on demand: nothing may request animation frames forever.
- Large typed arrays never go into reactive or deep-cloned state.

### Tests
- Test first: write the failing test, run it and show it fails, implement, show it passes.
- Each test opens with a comment saying what a failure means. Check a new test by breaking the
  code on purpose once.
- When a test exposes an edge case, fix the root cause with the smallest change; never weaken
  the test to make it pass.
- While working, run only the tests for what you changed. Run the full suite, the type check,
  the build and every playtest only before a merge or after a cross-cutting change.
- Golden files, baked assets and snapshots are approved outputs: show the change and ask before
  regenerating them.

### Look at it
- After any visual or interaction change, take a screenshot of the part you touched and *look
  at it* before saying it works. Run the relevant playtest; add or extend one for new behaviour.
- Check layouts at 1280x800 and a phone (`--size 390x844`) unless the plan says otherwise.
- Headless Chromium uses software GL: compare frame times in orders of magnitude only.

### When unsure
- Say so when confidence is low, and stop to ask at real ambiguity rather than guessing.
- When stuck after real attempts (a bug or a design question), get a second opinion (another
  agent or model, if you can call one) or say you are stuck and ask, rather than going around
  in circles.

## Containers

- The repo is mounted at `/work`. Containers run as `HOST_UID:HOST_GID` (`.env`, default 1000),
  so files they write belong to the user.
- **Images hold only pinned dependencies; code always comes from the mount**, so an edit never
  needs a rebuild and a run never uses a stale copy. The exception is a production image, which
  bakes the code in (the `add-tool` skill covers both).
- Generated data (downloads, builds, caches) lives outside the repo in `DATA_DIR` (`.env`),
  mounted at `/data` and served in dev as `/@fs/data/...`.
- New tool or service: the `add-tool` skill. Its Dockerfile opens with the build and run lines and why it
  is containerised.

## Sandbox notes

- **The sandbox's setup is in the repo** (`sbxenv.yaml` and the kit `sandbox/webapp-dev/`). It
  allows the egress the dev loop needs, publishes 5173, and runs `scripts/sandbox-setup.sh` on
  every start (log: `.cache/sandbox-setup.log`). `sbxenv.yaml` is read-only in the sandbox; the
  kit is not, and changes to it apply only when the user recreates the sandbox
  (`sbx env plan`, `sbx env rm`, `sbx env run`).
- Outbound traffic goes through a firewall. A blocked request returns 403 with the reason in its
  body, but inside the page it surfaces as a CORS error or `ERR_NAME_NOT_RESOLVED`:
  `curl -s <url>` shows the real reason. When the app needs a new host for good (tiles, a bucket,
  an API), add it to the runtime allow list in `sandbox/webapp-dev/spec.yaml` in the same
  change, and tell the user. Until they recreate the sandbox, they can allow it on their host
  with `sbx policy allow network <domain>`.
- If an image build fails with a certificate error (`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`,
  `CERTIFICATE_VERIFY_FAILED`), the proxy re-signs TLS and its CA is missing from the build
  context: `scripts/sandbox-setup.sh` copies it to `tools/browser/certs/` (git-ignored); rebuild.
- Docker's disk is small (about 10 GB; the browser image alone is 3.7 GB). On "no space left on
  device": `docker builder prune -af`, then remove images of other projects.
- A build that sits silent: rerun with `docker compose build --progress plain <service>` to see the step.
- Use `bash -l -c "..."` if a host tool is not on PATH.

## Docs

- `docs/llm/` holds docs written for agents: the plan, the webapp reference, one file per large
  feature's design. Keep them in step with the code in the same change.
- At the end of a session, or when asked to wrap up: the `handover` skill writes `RESUME.md`.

## Skills

Step-by-step procedures, one per directory: `.agents/skills/<name>/SKILL.md` (the Agent Skills
format). If your agent loads skills itself, use them that way. If not: before a task in this
table, read that skill's `SKILL.md` and follow it; it may point to scripts and references beside
it. The table is generated from the skills (`scripts/skills.sh --write`); do not edit it by hand.

<!-- skills:start -->
| Skill | Use it |
|---|---|
| `add-dependency` | before adding or upgrading any package, including bumps of Vite, TypeScript, Playwright or base images |
| `add-library` | when a feature needs 3D, a 2D canvas, a map, charts or a UI framework |
| `add-tool` | whenever something new needs to run besides the webapp, instead of installing anything on the host |
| `data-bucket` | when a static app needs data too large for the repo or produced by a prep pipeline |
| `feature` | when starting any new feature, milestone or non-trivial change |
| `handover` | at the end of a session, before a long pause, or when the user says to wrap up |
| `kickoff` | only when the user asks to kick off or set up the project; never on your own initiative, and never in a project that is already set up |
| `look` | after any visual or interaction change, before saying something works, and when the user reports something looks wrong |
| `playtest` | when a feature adds or changes an interaction, when reproducing a UI bug, or when asked to test a flow in the browser |
<!-- skills:end -->
