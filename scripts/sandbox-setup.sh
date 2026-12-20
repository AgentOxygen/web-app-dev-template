#!/bin/sh
# Gets a fresh clone ready to work in: .env, the pre-commit hook, the sandbox proxy's CA for image
# builds, the browser image, and the dev server. Safe to run again at any time; each step skips
# itself when already done. The sandbox kit (sandbox/webapp-dev) runs it on every sandbox start;
# outside a sandbox, run it by hand once after cloning.
#
#   scripts/sandbox-setup.sh     # by hand it prints; from the kit it logs to .cache/sandbox-setup.log
set -eu
cd "$(dirname "$0")/.."
mkdir -p .cache
[ -t 1 ] || exec >.cache/sandbox-setup.log 2>&1
echo "sandbox-setup $(date -u +%FT%TZ)"

if [ ! -f .env ]; then
  sed -e "s/^HOST_UID=.*/HOST_UID=$(id -u)/" -e "s/^HOST_GID=.*/HOST_GID=$(id -g)/" .env.example >.env
  echo ".env: created"
fi

git config core.hooksPath .githooks

# A sandbox proxy re-signs TLS; image builds must trust its CA (git-ignored, see the Dockerfile).
for crt in /usr/local/share/ca-certificates/*.crt; do
  if [ -f "$crt" ]; then cp -u "$crt" tools/browser/certs/; fi
done

# At sandbox start the Docker engine can come up after this script does.
i=0
until docker info >/dev/null 2>&1; do
  i=$((i + 1)); [ $i -gt 120 ] && { echo "docker: not reachable, skipped the image and the dev server"; exit 1; }
  sleep 1
done

docker compose build -q browser && echo "browser image: ready"
docker compose up -d web && echo "dev server: up on :5173"
