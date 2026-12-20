---
name: feature
description: The loop for building one feature end to end - branch, test first, build, look at it in the browser, pause for review with a clickable URL, commit on approval, full suite, merge with --no-ff. Use when starting any new feature, milestone or non-trivial change.
argument-hint: "<feature name or description>"
---

# Feature loop

One feature, one branch. The user approves each commit and each merge unless they have said
otherwise for this batch of work (then say in the handover that you did).

## Start

1. `git status`: the tree must be clean; if not, ask what to do with the changes.
2. `git checkout main && git checkout -b feature/<short-name>`, then `docker compose restart web`.
3. Read the plan's milestone for this feature. If it is more than a small change, write down the
   approach in a few lines (in the plan, or in `docs/llm/<feature>.md` for a large one) and say
   where confidence is low before building.

## Build

For each piece of logic (pure modules: rules, geometry, data shaping, state changes):

1. Write the failing test next to the module. It opens with a comment saying what a failure means.
2. `docker compose run --rm test src/path/thing.test.ts`: show it fails, for the right reason.
3. Implement the smallest thing that passes. Run the same test: show it passes.
4. For a new test file, break the code once on purpose and see the test catch it.

For the page:

- Every new interaction is a bus command (`command("area.verb", ...)`); its widget only dispatches.
- Every new clickable thing gets an entity: `data-app="<type>:<name>"` or `register(...)`.
- Colours from `theme.ts`. Anything animated reports through an idle check and stops requesting
  frames when it stops moving.
- Add or extend a playtest in `webapp/playtests/` (`/playtest`), run it, and look at its
  screenshots (`/look`).

## Review pause

1. Read your own diff (`git diff`) as a reviewer: simplest version? style matched? stray logs,
   debug code, hex colours outside the theme, dead code? Fix before showing.
2. Type check: `docker compose run --rm web npm run check`.
3. Show: what changed and why (short), the tests and playtests run with results, the screenshot
   paths you looked at, and the **full URL** that shows the change (with the query string that
   reaches the state, e.g. `http://localhost:5173/?view=...`). If no URL can reach the state,
   add a way (a query parameter, a fixture) first.
4. Ask whether to commit. Stop and wait.

## Commit (after approval)

One logical change per commit. Message: an imperative summary line (what, under 72 chars), a
blank line, then why and anything a later reader needs. Follow the attribution rule in effect.

## Merge (when the feature is done, after approval)

1. Full checks, and report each result:
   ```bash
   docker compose run --rm test
   docker compose run --rm web npm run check
   docker compose run --rm web npm run build
   docker compose run --rm browser webapp/playtests/*.json
   ```
   plus `docker compose run --rm --entrypoint node browser --test tools/browser/test/` if
   `tools/browser/` changed, and the test suites of any other changed tool.
2. Update `docs/llm/PLAN.md` (milestone status, decisions) and any `docs/llm/` file the feature
   changed, in a final commit on the branch (with approval).
3. Ask to merge. Then `git checkout main && git merge --no-ff feature/<name> -m "Merge feature/<name>: <what it adds>"`
   and `docker compose restart web`. Don't push unless asked; delete the branch only if asked.
