---
name: add-tool
description: Add a containerised tool or service with the project's shape - a Python data or prep script (uv-locked), a Node service such as a game or API server proxied by the dev server, or the single production image with its smoke test. Use whenever something new needs to run besides the webapp, instead of installing anything on the host.
argument-hint: "python <name> | node <name> | production"
---

# Adding a tool or service

Nothing is installed on the host. A tool is a directory under `tools/<name>/` (or a top-level
directory such as `prep/`, `server/` when it is a large part of the project) with:

- a `Dockerfile` that **opens with a comment**: why it is containerised, and the build and run lines;
- an image holding **only pinned dependencies**; the code runs from the repo mounted at `/work`,
  so an edit needs no rebuild and a run never uses a stale copy;
- a compose service (opt-in tools go under `profiles: [tools]`), running as
  `${HOST_UID:-1000}:${HOST_GID:-1000}`, with `HOME=/tmp`;
- tests, and a line in `CLAUDE.md`'s command list.

## Python (data prep, generators, analysis)

Verified 2026-12-20: Python 3.13 + uv 0.13.13, lock in 2 s, build in seconds, a run in 0.4 s.

`tools/<name>/pyproject.toml`:

```toml
[project]
name = "<name>"
version = "0"
requires-python = "==3.13.*"
dependencies = ["numpy==2.5.4"]          # exact pins, at least two weeks old

[dependency-groups]
dev = ["pytest==9.1.1"]
```

Lock (writes `uv.lock`, committed; it pins every transitive dependency):

```bash
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/work -w /work/tools/<name> \
  ghcr.io/astral-sh/uv:0.13.13-python3.13-trixie-slim uv lock
```

`tools/<name>/Dockerfile`:

```dockerfile
# <What it does, and why it runs in a container: pinned numerics give byte-identical outputs, ...>
#
#   docker compose build <name>                 # after changing pyproject.toml / uv.lock
#   docker compose run --rm <name> <args>       # run
#   docker compose run --rm --entrypoint python <name> -m pytest tools/<name>/tests
FROM python:3.13.17-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /usr/local/bin/uv
ENV UV_PROJECT_ENVIRONMENT=/venv UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never \
    PATH=/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/work HOME=/tmp
COPY pyproject.toml uv.lock /opt/tool/
RUN cd /opt/tool && uv sync --frozen --no-install-project
WORKDIR /work
```

`compose.yaml`:

```yaml
  <name>:
    profiles: [tools]
    build: tools/<name>
    user: "${HOST_UID:-1000}:${HOST_GID:-1000}"
    volumes: [".:/work", "${DATA_DIR:-./data}:/data"]
    entrypoint: ["python", "tools/<name>/<name>.py"]
```

- Outputs go to `/data` (that is `DATA_DIR`), never into the repo, unless they are small
  committed artifacts the app imports.
- Several Python tools sharing code: one dependencies-only image for all of them (one
  `pyproject.toml`), each its own compose service with a different entrypoint.
- Parameters with units and a source live in a config file (`config/<name>.toml`), checked on
  load; no magic numbers in code. Seeded randomness only, so a seed always gives the same output.
- Outputs that must not drift get golden hashes in a test; regenerating them needs the user's say-so.
- Numba: `@njit(cache=True)` with `NUMBA_CACHE_DIR=/data/cache/numba`; no `fastmath`, no
  parallel reductions, so results stay deterministic.

## Node service (API, game server, generator endpoint)

Reuse the `x-node` anchor in `compose.yaml` with its own `working_dir` (`/work/server`) and
`package.json`; add its install to the `deps` service's command (or a `deps-server` service it
depends on). The dev server proxies it, so the browser makes no cross-origin call:

```ts
// webapp/vite.config.ts, server:
proxy: { "/api": { target: "http://server:3001", rewrite: (p) => p.replace(/^\/api/, "") } },
```

The service is not published; only `web` is. Server-Sent Events work through this proxy. The
webapp codes against an `Api` interface (`src/api.ts`) with an in-browser mock first; the fetch
client replaces the mock when the server exists. Never compute legality or authority on the
client beyond what the server also enforces, and pin any shared rule with a test on both sides.

## Production image (one service: server + built webapp)

Only when the app is deployed as a container. A `Dockerfile` at the repo root, multi-stage:
build the webapp (`npm ci`, `vite build`), then a runtime stage with `npm ci --omit=dev` for the
server, the built `dist/` copied in, `USER node`, a `VOLUME` for saved state, `EXPOSE`, and a
`HEALTHCHECK` using `node -e "fetch(...)"`. **The code is baked in** (the one exception to the
mount rule). `.dockerignore` is an allowlist (`*` then `!` the paths the build needs), so data,
scans and playtest output never reach the build.

Add `deploy/smoke.sh`: build the image, run it on its own network with a fresh volume, wait for
healthy, run the playtests against it with the browser image (`--url http://<container>:<port>/`),
restart it and check state survived, remove everything on exit (`trap`). Run it after any change
to the server or the build.
