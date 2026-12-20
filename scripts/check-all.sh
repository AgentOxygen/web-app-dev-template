#!/bin/sh
# The full suite, run before every merge: unit tests, type check, build, every playtest, the
# skills check, and the browser tool's own tests when tools/browser changed on this branch.
# One PASS/FAIL line per step (with the tail of the output on failure); exit 1 if any failed.
#
#   scripts/check-all.sh
set -u
cd "$(dirname "$0")/.."
out=$(mktemp)
failed=0
step() {
  name=$1; shift
  start=$(date +%s)
  if "$@" >"$out" 2>&1; then
    echo "PASS  $name ($(($(date +%s) - start)) s)"
  else
    echo "FAIL  $name"; tail -25 "$out" | sed 's/^/      /'; failed=1
  fi
}

step "unit tests" docker compose run --rm test
step "type check" docker compose run --rm web npm run check
step "build" docker compose run --rm web npm run build
step "browser image" docker compose build -q browser
step "dev server" sh -c 'docker compose up -d web && i=0; until curl -sf -o /dev/null http://localhost:5173/; do i=$((i+1)); [ $i -gt 60 ] && exit 1; sleep 0.5; done'
step "playtests" sh -c 'docker compose run --rm browser webapp/playtests/*.json'
step "skills" scripts/skills.sh
base=$(git merge-base HEAD main 2>/dev/null || echo HEAD)
if git diff --name-only "$base" -- tools/browser | grep -q . || git status --porcelain -- tools/browser | grep -q .; then
  step "browser tool tests" docker compose run --rm --entrypoint node browser --test tools/browser/test/
fi

rm -f "$out"
[ $failed -eq 0 ] && echo "all passed" || echo "some checks FAILED"
exit $failed
