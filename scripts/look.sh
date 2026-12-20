#!/bin/sh
# Look at a page: makes sure the dev server and the browser image are up, loads the page once it
# is ready and idle, and prints the browser tool's JSON (errors, failed requests, the screenshot
# path). Anything after the path goes to the browser tool (--size 390x844, --text, --clip ...).
#
#   scripts/look.sh                         # http://localhost:5173/ -> .shots/look/page.png
#   scripts/look.sh '/?view=map' --size 390x844 --shot look/map-phone.png
#   scripts/look.sh / --text                # also an accessibility snapshot, for text-only models
set -eu
cd "$(dirname "$0")/.."
path=${1:-/}
[ $# -gt 0 ] && shift
curl -sf -o /dev/null http://localhost:5173/ || {
  docker compose up -d web >/dev/null 2>&1
  i=0; until curl -sf -o /dev/null http://localhost:5173/; do i=$((i + 1)); [ $i -gt 60 ] && { echo "dev server did not start: docker compose logs web" >&2; exit 1; }; sleep 0.5; done
}
# Built explicitly: an implicit build inside `run` prints its log on stdout and breaks the JSON.
docker compose build -q browser >/dev/null 2>&1
case " $* " in *" --shot "*) shot= ;; *) shot="--shot look/page.png" ;; esac
# shellcheck disable=SC2086
exec docker compose run --rm browser "http://localhost:5173${path}" --wait 'window.app.ready && window.app.idle' $shot "$@" 2>/dev/null
