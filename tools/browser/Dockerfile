# Headless Chromium for checking the page: console errors, failed requests, screenshots and JSON
# playtests with real input (cli.mjs). Containerised because the Playwright image ships the browser
# with every library it needs (no apt install, which sandbox firewalls often block), and a pinned
# version makes screenshots comparable between machines.
#
#   docker compose build browser                 # once, and after changing this file or package.json
#   docker compose run --rm browser http://localhost:5173/ --shot home.png
#   docker compose run --rm browser webapp/playtests/smoke.json
#
# Only playwright-core is baked in (at /node_modules, which Node finds by walking up from the
# mount); the tool's code runs from the repo at /work/tools/browser, so an edit needs no rebuild.
# The image tag and playwright-core in package.json must be the same version: bump them together.
FROM mcr.microsoft.com/playwright:v1.65.2-noble

# Optional: a forward-proxy CA to trust at build time (a sandbox whose proxy re-signs HTTPS).
# The directory always exists (.gitkeep); only *.crt files are picked up.
COPY certs/ /usr/local/share/ca-certificates/

COPY package.json package-lock.json /
RUN update-ca-certificates \
  && cd / && NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt npm ci --omit=dev --no-audit --no-fund \
  && npm cache clean --force

ENTRYPOINT ["node", "/work/tools/browser/cli.mjs"]
