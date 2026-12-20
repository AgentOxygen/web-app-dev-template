---
name: add-dependency
description: Propose, pin and install an npm (or Python) dependency the way this project requires - justified, exact version at least two weeks old, peers checked, installed inside the container, recorded in the plan. Use before adding or upgrading any package, including bumps of Vite, TypeScript, Playwright or base images.
argument-hint: "<package> [why]"
---

# Adding or upgrading a dependency

A dependency is a last resort: first code already in the repo, then the platform and standard
library. Every package is pinned to an exact version at least two weeks old.

## 1. Justify

In one or two lines: what real work it removes, what the platform alternative would cost, and
what it weighs. If the honest answer is "fifty lines of our own code", write the fifty lines.

## 2. Pick the version

```bash
docker compose run --rm --no-deps web node /work/.claude/skills/add-dependency/pick-version.mjs <pkg> [@types/<pkg>]
```

It prints the newest stable version at least 14 days old, its peer dependencies and size. Check
the peers against what is pinned in `webapp/package.json`: a peer range that excludes our
TypeScript or Vite major means a different version, or a different package. (Seen: svelte-check
4.7 accepts TypeScript 5-6 only; the release that accepts 7.1 was days old, so Svelte projects
pin TypeScript 6.) `@types/*` packages match the library's version.

Base images follow the same rule: pick a tag pushed at least two weeks ago, exact (`node:26.14.0-slim`,
never `node:26` or `latest`). The Playwright image tag and `playwright-core` in
`tools/browser/package.json` always move together.

## 3. Ask

Propose: package, version, age, size, why, and what was rejected. Wait for approval.

## 4. Install, inside the container

```bash
docker compose run --rm web npm install -E <pkg>@<version>        # runtime
docker compose run --rm web npm install -E -D <pkg>@<version>     # build and test only
docker compose restart web                                       # the dev server picks it up
```

Check that `package.json` has the bare exact version (no `^`), and that `package-lock.json`
changed with it; they are committed together. Never run npm on the host.

Python tools pin in their `pyproject.toml` (`name==x.y.z`) and lock with uv (`/add-tool`).

## 5. Verify and record

- `docker compose run --rm web npm run check`, the related tests, and `npm run build`: note the
  bundle size change (`dist/assets/*.js`, gzip column). A library over ~100 kB gzip that only
  some views need is loaded with `await import()` where it is used.
- The first page load after a new dependency makes Vite optimize it and reload once; that is
  not an error.
- Look at the page (`/look`).
- Add a row (or update the version) in `docs/llm/PLAN.md` section 3: choice, why, rejected.
