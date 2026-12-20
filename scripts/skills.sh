#!/bin/sh
# Validates the agent skills against the Agent Skills spec and checks (or, with --write, rewrites)
# the skills index in AGENTS.md. See scripts/skills.py. Runs in the uv image, with the reference
# validator pinned to a commit; its download is cached in .cache/uv (git-ignored).
set -eu
cd "$(dirname "$0")/.."
SKILLS_REF="https://github.com/agentskills/agentskills/archive/83021e2be457a9b6679148719c1f6074f0ad975e.tar.gz#subdirectory=skills-ref"
mkdir -p .cache/uv
exec docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e UV_CACHE_DIR=/work/.cache/uv \
  -v "$PWD":/work -w /work ghcr.io/astral-sh/uv:0.13.13-python3.13-trixie-slim \
  uv run --quiet --no-project --with "skills-ref @ $SKILLS_REF" python scripts/skills.py "$@"
